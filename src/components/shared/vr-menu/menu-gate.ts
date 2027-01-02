import type { AframeEntity, AframeScene, XrFrame, XrInputSource } from '../aframe/aframe.types';
import type { FrameGate } from '../aframe/frame-gate.types';
import { getThree } from '../aframe/three-global';
import type { ThreeObject } from '../aframe/three.types';
import { isXrPresenting } from '../aframe/xr-presenting';
import { handRays } from '../portals/hand-rays';
import { isDown } from '../portals/is-down';
import { LongPress } from '../portals/long-press';
import { HOLD_MS } from '../portals/portal-gate';
import { PressShield } from '../portals/press-shield';
import { CardBoard } from './card-board';
import { NAME_MAX, NAME_MIN, endCard, nameCard, pauseCard, startCard } from './menu-cards';
import type { MenuGateOptions, OpenCard } from './menu-gate.types';
import { MenuTag } from './menu-tag';
import { ScoreKeeper } from './score-keeper';
import { StatusStrip } from './status-strip';
import { Tutorial } from './tutorial';
import type { Card, MenuAction, MenuContext } from './vr-menu.types';

/** The game still gets these frames, to draw its pause and to tell the others in the room. */
const LAST_FRAMES_MS = 200;
/** So a shot of the end of the run doesn't press a button. */
const END_LOCK_MS = 1500;
/** The note over the hand goes away by itself. */
const TAG_MS = 20000;
const TRIGGER = 0;
const STICK = 3;
const MENU_BUTTONS = [4, 5];

/**
 * The menu that every game shares in the headset: how to play, pause, end of the run and, the first time, a tutorial.
 * X or Y opens it. It takes the frames of the game while it is open, and passes the rest to the portals.
 */
export class MenuGate implements FrameGate {
  private readonly shield = new PressShield();
  private readonly stick = new LongPress(HOLD_MS);
  private readonly keeper: ScoreKeeper;
  private readonly held = new Set<XrInputSource>();
  private board: CardBoard | null = null;
  private strip: StatusStrip | null = null;
  private tag: MenuTag | null = null;
  private tutorial: Tutorial | null = null;
  private card: OpenCard | null = null;
  private openedAt = 0;
  private enteredAt = 0;
  private stickSince: number | null = null;
  private overAt: number | null = null;
  /** The end of this run has been seen, in the headset or on the page. */
  private hasEnded = false;
  private isInVr = false;
  private isAsking = false;
  /** The buttons that chose are still down: the game would take them for its own. */
  private isLettingGo = false;
  private wasMenuDown = false;
  private hasOpened = false;
  private name = '';

  constructor(private readonly options: MenuGateOptions) {
    this.keeper = new ScoreKeeper(options.host);
  }

  holds(time: number, scene: AframeScene | undefined, frame?: XrFrame): boolean {
    const { portals } = this.options;
    if (!scene || !isXrPresenting(scene)) {
      if (this.isInVr) this.leave();
      if (this.options.host.moment() !== 'over') this.hasEnded = false;
      return portals.holds(time, scene, frame);
    }
    if (!this.isInVr) this.enter(time, scene);
    if (this.card !== 'tutorial' && !this.isLettingGo) {
      const isHeld = portals.holds(time, scene, frame);
      if (portals.isOpen || isHeld) {
        this.board?.hide();
        if (this.tag) this.tag.plate.mesh.visible = false;
        // The trigger that closed the ring doesn't choose here.
        this.held.clear();
        for (const source of this.sources(scene)) if (isDown(source, TRIGGER)) this.held.add(source);
        return isHeld;
      }
    }
    const sources = this.sources(scene);
    if (this.isLettingGo) {
      if (sources.some((source) => [TRIGGER, STICK, ...MENU_BUTTONS].some((button) => isDown(source, button)))) return true;
      this.isLettingGo = false;
      if (!this.card) this.shield.lower();
    }
    this.followRun(time, scene);
    this.listen(time, scene, sources);
    const rays = handRays(getThree(), scene, frame, sources);
    this.drawStrip(scene);
    this.drawTag(time, scene, rays.find(({ source }) => source.handedness === 'left')?.ray.origin ?? null);
    if (this.card) this.useCard(time, scene, rays);
    return this.isStill(time);
  }

  dispose(): void {
    this.shield.lower();
    for (const part of [this.board, this.strip, this.tag]) part?.dispose();
    if (this.strip) this.strip = null;
    this.board = this.tag = null;
    this.card = null;
  }

  private sources(scene: AframeScene): XrInputSource[] {
    return [...(scene.renderer?.xr?.getSession?.()?.inputSources ?? [])];
  }

  /** A game that waits for the player may go on moving behind the card; a run may not. */
  private isStill(time: number): boolean {
    if (this.isLettingGo) return true;
    if (!this.card || this.options.host.moment() !== 'playing') return false;
    return time - this.openedAt > LAST_FRAMES_MS;
  }

  private enter(time: number, scene: AframeScene): void {
    const { memory, isRoom } = this.options;
    this.isInVr = true;
    this.enteredAt = time;
    this.overAt = null;
    if (isRoom()) return;
    if (!memory.hasLearnt()) return this.teach(time, scene);
    this.greet(time, scene);
  }

  private teach(time: number, scene: AframeScene): void {
    this.tutorial = new Tutorial(this.options.host.gripUse);
    this.stickSince = null;
    this.open('tutorial', time, scene);
  }

  /** The first card: how to play, or the pause of a run that began on the page. */
  private greet(time: number, scene: AframeScene): void {
    const { host } = this.options;
    const isRunning = host.moment() === 'playing' && !host.isUntouched?.();
    if (host.moment() !== 'over') this.open(isRunning ? 'pause' : 'start', time, scene);
    else this.close();
  }

  private leave(): void {
    this.isInVr = false;
    this.isLettingGo = false;
    this.tutorial = null;
    this.close();
    if (this.strip) this.strip.mesh.visible = false;
    if (this.tag) this.tag.plate.mesh.visible = false;
  }

  private open(card: OpenCard, time: number, scene: AframeScene): void {
    const three = getThree();
    const world: ThreeObject = (scene as AframeEntity).object3D;
    if (!three || !world || !scene.camera) return;
    if (!this.board) {
      this.board = new CardBoard(three, this.options.color);
      world.add(this.board.group);
    }
    this.board.place(scene.camera.getWorldPosition(new three.Vector3()), scene.camera.getWorldDirection(new three.Vector3()));
    this.card = card;
    this.openedAt = time;
    this.isAsking = false;
    this.held.clear();
    for (const source of this.sources(scene)) if (isDown(source, TRIGGER)) this.held.add(source);
    this.shield.raise();
    if (card !== 'end' && card !== 'name') this.options.run(() => this.options.host.setPaused(true));
  }

  private close(): void {
    this.card = null;
    this.isAsking = false;
    this.board?.hide();
    if (!this.isLettingGo) this.shield.lower();
  }

  /** Back to the game, once the player lets the buttons go. */
  private goOn(work: () => void): void {
    this.isLettingGo = true;
    this.close();
    this.shield.raise();
    this.options.run(work);
  }

  private followRun(time: number, scene: AframeScene): void {
    if (this.options.host.moment() !== 'over') {
      this.overAt = null;
      this.hasEnded = false;
      if (this.card === 'end' || this.card === 'name') this.close();
      return;
    }
    if (this.overAt === null) {
      this.overAt = time;
      if (!this.hasEnded) this.keeper.reset();
      this.hasEnded = true;
      if (this.card === 'pause') this.close();
    } else if (!this.card && this.overAt >= 0 && time - this.overAt >= END_LOCK_MS) {
      // Once for each run: the guest of a room may close it and wait.
      this.overAt = -1;
      this.open('end', time, scene);
    }
  }

  private listen(time: number, scene: AframeScene, sources: readonly XrInputSource[]): void {
    const left = sources.find(({ handedness }) => handedness === 'left');
    const isMenuDown = Boolean(left && MENU_BUTTONS.some((button) => isDown(left, button)));
    const isNew = isMenuDown && !this.wasMenuDown;
    this.wasMenuDown = isMenuDown;
    if (this.card === 'tutorial') {
      const isStickDown = Boolean(left && isDown(left, STICK));
      this.stickSince = isStickDown ? (this.stickSince ?? time) : null;
      if (this.stick.step(time, isStickDown)) this.tutorial?.holdStick();
      if (isNew) this.tutorial?.pressMenu();
      return;
    }
    if (!isNew) return;
    if (this.card === 'pause') return this.goOn(() => this.options.host.setPaused(false));
    if (this.card) return;
    this.hasOpened = true;
    if (this.options.host.moment() === 'over') this.open('end', time, scene);
    else this.open('pause', time, scene);
  }

  private useCard(time: number, scene: AframeScene, hands: ReturnType<typeof handRays>): void {
    this.keepInFront(time, scene);
    this.board?.show(this.draw(time), hands.map(({ ray }) => ray));
    hands.forEach(({ source }, hand) => {
      const isPressed = isDown(source, TRIGGER);
      const isNew = isPressed && !this.held.has(source);
      if (isPressed) this.held.add(source);
      else this.held.delete(source);
      const button = isNew && this.card ? this.board?.target(hand) : null;
      if (!button) return;
      void source.gamepad?.hapticActuators?.[0]?.pulse?.(0.4, 30);
      this.options.sound.unlockAudio();
      this.options.sound.playMove();
      this.act(button.action, time, scene);
    });
  }

  private keepInFront(time: number, scene: AframeScene): void {
    const three = getThree();
    if (!three || !scene.camera) return;
    this.board?.follow(time, scene.camera.getWorldPosition(new three.Vector3()), scene.camera.getWorldDirection(new three.Vector3()));
  }

  private draw(time: number): Card {
    if (this.card === 'tutorial' && this.tutorial) {
      return this.tutorial.card(this.stickSince === null ? 0 : Math.min(1, Math.round(((time - this.stickSince) / HOLD_MS) * 20) / 20));
    }
    if (this.card === 'name') return nameCard(this.name);
    const context = this.context();
    return this.card === 'start' ? startCard(context) : this.card === 'end' ? endCard(context) : pauseCard(context);
  }

  private context(): MenuContext {
    const { host, title, sound, isRoom, playerName } = this.options;
    return {
      title,
      controls: host.controls,
      option: host.option?.label() ?? null,
      isMusicOn: sound.musicEnabled(),
      isSoundOn: sound.sfxEnabled(),
      isRoom: isRoom() && Boolean(host.room),
      again: host.room?.again() ?? '',
      isAsking: this.isAsking,
      end: this.card === 'end' ? host.end() : null,
      save: this.keeper.button(playerName()),
    };
  }

  private act(action: MenuAction, time: number, scene: AframeScene): void {
    const { host, sound, portals, run } = this.options;
    const wasAsking = this.isAsking;
    this.isAsking = false;
    if (action.startsWith('key-')) {
      if (this.name.length < NAME_MAX) this.name += action.slice(4);
      return;
    }
    switch (action) {
      case 'play':
        if (this.card === 'end' && this.options.isRoom() && host.room) return run(() => host.room?.onAgain());
        return this.goOn(() => host.play());
      case 'resume':
        return this.goOn(() => host.setPaused(false));
      case 'restart':
        if (wasAsking) return this.goOn(() => host.play());
        this.isAsking = true;
        return;
      case 'leave-room':
        if (wasAsking || this.card === 'end') return this.goOn(() => host.room?.leave());
        this.isAsking = true;
        return;
      case 'option':
        return run(() => host.option?.next());
      case 'music':
        return run(() => sound.toggleMusic());
      case 'sound':
        return run(() => sound.toggleSfx());
      case 'portals':
        return portals.openRing(time, scene);
      case 'leave-vr':
        return run(() => void scene.exitVR?.());
      case 'tutorial':
        return this.teach(time, scene);
      case 'skip':
      case 'next':
        return this.learn(action, time, scene);
      default:
        this.actOnScore(action);
    }
  }

  private learn(action: MenuAction, time: number, scene: AframeScene): void {
    this.tutorial?.act(action);
    if (!this.tutorial?.isOver) return;
    this.tutorial = null;
    this.hasOpened = true;
    this.options.memory.keepLearnt();
    this.greet(time, scene);
  }

  private actOnScore(action: MenuAction): void {
    const { playerName, setPlayerName, run } = this.options;
    if (action === 'erase') this.name = this.name.slice(0, -1);
    else if (action === 'name-back') this.card = 'end';
    else if (action === 'save' && playerName() === null) this.card = 'name';
    else if (action === 'save') run(() => void this.keeper.save());
    else if (action === 'name-done' && this.name.length >= NAME_MIN) {
      this.card = 'end';
      run(() => {
        setPlayerName(this.name);
        void this.keeper.save();
      });
    }
  }

  private drawStrip(scene: AframeScene): void {
    const { host, color } = this.options;
    const three = getThree();
    if (!host.strip || !three) return;
    if (!this.strip) {
      this.strip = new StatusStrip(three, host.strip.place, color);
      (scene as AframeEntity & { object3D: ThreeObject }).object3D.add(this.strip.mesh);
    }
    this.strip.mesh.visible = host.moment() === 'playing' && this.card !== 'tutorial' && this.card !== 'start';
    if (this.strip.mesh.visible) this.strip.show(host.strip.data());
  }

  private drawTag(time: number, scene: AframeScene, hand: { x: number; y: number; z: number } | null): void {
    const three = getThree();
    const isWanted = !this.card && !this.hasOpened && time - this.enteredAt < TAG_MS;
    if (!three || !scene.camera || (!this.tag && !isWanted)) return;
    if (!this.tag) {
      this.tag = new MenuTag(three);
      (scene as AframeEntity & { object3D: ThreeObject }).object3D.add(this.tag.plate.mesh);
    }
    this.tag.follow(isWanted ? hand : null, scene.camera.getWorldPosition(new three.Vector3()));
  }
}
