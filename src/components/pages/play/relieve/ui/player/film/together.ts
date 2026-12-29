import { keepUp } from '../../../domain/together/keep-up';
import type { Wish } from '../../../domain/together/together.types';
import type { Companion, TogetherReel } from './together.types';

/** Keeps the film at the same point for everybody in the room. The host leads and the others follow. */
export class Together {
  constructor(
    private readonly companion: Companion,
    private readonly reel: TogetherReel,
  ) {}

  /** Called on every frame. False while the film has to stay still for the sake of the others. */
  update(now: number): boolean {
    const { companion, reel } = this;
    if (companion.role === 'host') {
      for (const wish of companion.takeWishes()) {
        if (wish.do === 'seek') reel.seek(wish.time);
        else if (wish.do === 'start-now') reel.startNow();
        else reel[wish.do]();
      }
      return companion.isEveryoneReady;
    }
    const { host } = companion;
    reel.setWantsPlay(host?.wantsPlay ?? false);
    if (!host) return false;
    this.follow(companion.positionAt(now), host.runs);
    return host.runs;
  }

  /** Called after it: tells the others how things are here. */
  tell(now: number): void {
    const { companion, reel } = this;
    if (companion.role === 'host') companion.tell(reel.pace(), now);
    else companion.tell(reel.isReady(), now);
  }

  /** In the room of somebody else, what the viewer presses is for the host to do. False if it has to be done here. */
  asks(wish: Wish): boolean {
    if (this.companion.role === 'host') {
      if (wish.do === 'start-now') this.companion.goOn();
      return false;
    }
    this.companion.ask(wish);
    return true;
  }

  end(): void {
    this.reel.video.playbackRate = 1;
  }

  private follow(position: number, runs: boolean): void {
    const { video } = this.reel;
    if (video.seeking) return;
    const { jumpTo, rate } = keepUp(video.currentTime, position, runs);
    if (jumpTo !== null) this.reel.seek(jumpTo);
    if (Math.abs(video.playbackRate - rate) > 0.004) video.playbackRate = rate;
  }
}
