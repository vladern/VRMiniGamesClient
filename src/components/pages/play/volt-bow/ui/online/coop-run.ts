import { runPacket } from '../../domain/coop/run-packet';
import { RunMirror } from '../../domain/coop/run-mirror';
import { VoltBowEngine } from '../../domain/volt-bow.engine';
import type { Shot, VoltBowEvent, VoltBowState } from '../../domain/volt-bow.types';
import { CoopLink } from './coop-link';
import type { CoopChannel, CoopFrame, Partner } from './coop-link.types';

/** Both sides are told of these by their own hands, before the host answers. */
const OWN: readonly VoltBowEvent['type'][] = ['shot', 'charged'];

/**
 * The run that is on, alone or with a friend. Alone and as the host it keeps the rules here;
 * as the guest it shows the run of the host and sends it the shots.
 */
export class CoopRun {
  partner: Partner | null = null;
  /** The friend is in the room but has stopped answering. */
  isWaiting = false;
  isPartnerPaused = false;
  /** Guest: the host has gone, and the run with them. */
  isOver = false;
  private engine = new VoltBowEngine();
  private mirror: RunMirror | null = null;
  private link: CoopLink | null = null;
  private role: 'host' | 'guest' | null = null;
  private seen: Record<string, unknown> | null = null;
  private news: VoltBowEvent[] = [];
  private nowS = 0;
  private friend: string | undefined;

  constructor(private readonly channel: CoopChannel) {}

  /** 0, or 1 for the guest. */
  get seat(): number {
    return this.role === 'guest' ? 1 : 0;
  }

  getState(): VoltBowState {
    return (this.mirror ?? this.engine).getState();
  }

  /** The friend who has shot in this run; undefined when it is of one player. Only the host knows. */
  crewMate(): string | undefined {
    const shots = this.engine.getState().archers[1]?.shots ?? 0;
    return shots > 0 ? this.friend : undefined;
  }

  loose(shot: Shot): VoltBowEvent[] {
    if (!this.mirror) {
      const events = this.engine.loose(shot);
      this.link?.tell(events, this.nowS);
      return events;
    }
    const events = this.mirror.loose(shot);
    if (events.length > 0) this.link?.shoot(shot, this.nowS);
    return events;
  }

  /** A new run from the menu. The guest can't: in a room the run is of the host. */
  begin(): VoltBowEvent[] {
    if (this.mirror) return [];
    const events = this.engine.begin();
    this.link?.tell(events, this.nowS);
    return events;
  }

  takeCharge(): boolean {
    return (this.mirror ?? this.engine).takeCharge();
  }

  /** Something that only the page knows, for the friend too. */
  tell(event: VoltBowEvent): void {
    if (!this.mirror) this.link?.tell([event], this.nowS);
  }

  step(frame: CoopFrame): VoltBowEvent[] {
    const { dt, nowS, isPaused } = frame;
    this.nowS = nowS;
    this.meet();
    this.news = [];
    if (this.link) this.listen(this.link);
    const isStopped = isPaused || this.isWaiting || this.isPartnerPaused;
    if (!isStopped) this.advance(dt);
    if (this.link) this.talk(this.link, frame);
    return this.news;
  }

  /** Follows who is in the room. */
  private meet(): void {
    const isTogether = this.channel.status() === 'connected' || this.channel.status() === 'finished';
    const role = isTogether ? this.channel.role() : null;
    if (role === this.role) return;
    if (this.role === 'guest') this.engine = new VoltBowEngine();
    this.role = role;
    this.link = role ? new CoopLink(this.nowS) : null;
    this.mirror = role === 'guest' ? new RunMirror(new VoltBowEngine().getState()) : null;
    this.partner = null;
    this.isWaiting = false;
    this.isPartnerPaused = false;
    this.isOver = false;
    this.engine.crew = 1;
    this.seen = null;
  }

  private listen(link: CoopLink): void {
    const packet = this.channel.opponentState();
    if (packet && packet !== this.seen) {
      this.seen = packet;
      this.read(link, packet);
    }
    const isGone = link.isGone(this.nowS);
    const isFighting = ['wave', 'break'].includes(this.getState().status);
    this.isOver = isGone && this.role === 'guest';
    this.isWaiting = isFighting && !isGone && link.isSilent(this.nowS);
    this.isPartnerPaused = isFighting && !isGone && link.isPartnerPaused;
    if (isGone) this.partner = null;
    if (this.role === 'host') this.engine.crew = this.partner ? 2 : 1;
  }

  private read(link: CoopLink, packet: Record<string, unknown>): void {
    const news = link.receive(packet, this.nowS);
    if (!news) return;
    if (this.mirror) {
      if (news.isNewPartner) this.mirror = new RunMirror(new VoltBowEngine().getState());
      if (news.run) this.mirror.receive(news.run, this.isPartnerPaused ? 0 : link.lagS);
      this.news.push(...news.events.filter(({ type, archer }) => !(OWN.includes(type) && archer === this.seat)));
      return;
    }
    for (const shot of news.shots) {
      const events = this.engine.loose({ ...shot, archer: 1 });
      link.tell(events, this.nowS);
      this.news.push(...events);
    }
  }

  private advance(dt: number): void {
    if (this.mirror) return this.mirror.step(dt);
    const events = this.engine.step(dt);
    this.link?.tell(events, this.nowS);
    this.news.push(...events);
  }

  private talk(link: CoopLink, { dt, pose, isPaused }: CoopFrame): void {
    const seen = link.isGone(this.nowS) ? null : link.pose(dt);
    if (seen) {
      this.friend = this.channel.opponentName();
      this.partner = { name: this.friend, seat: 1 - this.seat, pose: seen, bowlS: link.partnerBowlS };
    }
    const state = this.getState();
    const packet = link.packet({ pose, isPaused, bowlS: state.archers[this.seat]?.bowlS ?? 0 }, this.nowS);
    if (!packet) return;
    if (this.mirror) this.channel.sendState({ ...packet });
    else this.channel.sendState({ ...packet, run: runPacket(state) }, state.score);
  }
}
