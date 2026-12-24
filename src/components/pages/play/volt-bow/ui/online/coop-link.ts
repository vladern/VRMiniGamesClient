import type { ArcherPose, NumberedEvent, NumberedShot, SharedRun } from '../../domain/coop/coop.types';
import { readRun } from '../../domain/coop/run-packet';
import { eventTuple, poseTuple, shotTuple, toEvent, toPose, toShot } from '../../domain/coop/tuples';
import type { Shot, VoltBowEvent } from '../../domain/volt-bow.types';
import type { CoopPacket } from './coop-link.types';
import { easePose } from './ease-pose';

const SEND_EVERY_S = 0.05;
/** Packets can get lost: each event goes in all of them for this long. */
const REPEAT_S = 0.7;
/** Without news for this long, the other player is not there for now; and after the second time, they have gone. */
const SILENT_S = 2;
const GONE_S = 10;
const POSE_SPEED = 16;
const MAX_LATE_S = 0.5;

/** One side of the talk between two players: numbers what it sends, drops what comes twice and measures the delay. */
export class CoopLink {
  /** From 1 to a million, so that 0 is never one. */
  private readonly id = 1 + Math.floor(Math.random() * 1e6);
  private last: { packet: CoopPacket; atS: number } | null = null;
  private lastEvent = 0;
  private lastShot = 0;
  private made = 0;
  private events: (NumberedEvent & { atS: number })[] = [];
  private shots: (NumberedShot & { atS: number })[] = [];
  private shown: ArcherPose | null = null;
  private roundS = 0;
  private sentS = -1;

  /** `nowS` is the moment when both have met. */
  constructor(private readonly metS: number) {}

  /** Seconds that a packet takes to arrive. */
  get lagS(): number {
    return Math.min(MAX_LATE_S, this.roundS / 2);
  }

  get isPartnerPaused(): boolean {
    return this.last?.packet.isPaused ?? false;
  }

  get partnerBowlS(): number {
    return this.last?.packet.bowlS ?? 0;
  }

  isSilent(nowS: number): boolean {
    return nowS - (this.last?.atS ?? this.metS) > SILENT_S;
  }

  isGone(nowS: number): boolean {
    return nowS - (this.last?.atS ?? this.metS) > GONE_S;
  }

  /** The other player, moving smoothly; null until the first packet. */
  pose(dt: number): ArcherPose | null {
    if (!this.last) return null;
    const pose = toPose(this.last.packet.pose);
    this.shown = this.shown ? easePose(this.shown, pose, 1 - Math.exp(-dt * POSE_SPEED)) : pose;
    return this.shown;
  }

  /** What is new in a packet; null when it is an old one or not from this game. */
  receive(raw: Record<string, unknown>, nowS: number): { run: SharedRun | null; events: VoltBowEvent[]; shots: Shot[]; isNewPartner: boolean } | null {
    const packet = raw as unknown as CoopPacket;
    if (typeof packet.id !== 'number' || typeof packet.t !== 'number' || !Array.isArray(packet.pose)) return null;
    const isNewPartner = packet.id !== this.last?.packet.id;
    if (isNewPartner) {
      this.lastEvent = 0;
      this.lastShot = 0;
    } else if (this.last && packet.t <= this.last.packet.t) return null;
    this.last = { packet, atS: nowS };
    this.measure(packet, nowS);
    const got = packet.got ?? 0;
    this.shots = this.shots.filter(({ n }) => n > got);
    const events = (packet.events ?? []).filter(([n]) => n > this.lastEvent);
    const shots = (packet.shots ?? []).filter(([n]) => n > this.lastShot);
    this.lastEvent = Math.max(this.lastEvent, ...events.map(([n]) => n));
    this.lastShot = Math.max(this.lastShot, ...shots.map(([n]) => n));
    return {
      isNewPartner,
      run: readRun(packet.run),
      events: events.map(([, ...event]) => toEvent(event)),
      shots: shots.map(([, agoS, ...shot]) => ({ ...toShot(shot), lateS: Math.min(MAX_LATE_S, agoS + this.lagS) })),
    };
  }

  tell(events: readonly VoltBowEvent[], nowS: number): void {
    for (const event of events) this.events.push({ n: ++this.made, event, atS: nowS });
  }

  shoot(shot: Shot, nowS: number): void {
    this.shots.push({ n: ++this.made, shot, atS: nowS });
  }

  /** The next packet, or null when it is too soon for it. */
  packet(about: Pick<CoopPacket, 'isPaused' | 'bowlS'> & { pose: ArcherPose }, nowS: number): CoopPacket | null {
    if (nowS - this.sentS < SEND_EVERY_S) return null;
    this.sentS = nowS;
    this.events = this.events.filter(({ atS }) => nowS - atS < REPEAT_S);
    // The host that never answers will not want a shot of long ago.
    this.shots = this.shots.filter(({ atS }) => nowS - atS < SILENT_S);
    return {
      id: this.id,
      t: nowS,
      echo: this.last ? [this.last.packet.t, nowS - this.last.atS] : null,
      isPaused: about.isPaused,
      bowlS: about.bowlS,
      pose: poseTuple(about.pose),
      got: this.lastShot,
      events: this.events.map(({ n, event }) => [n, ...eventTuple(event)]),
      shots: this.shots.map(({ n, shot, atS }) => [n, nowS - atS, ...shotTuple(shot)]),
    };
  }

  private measure({ echo }: CoopPacket, nowS: number): void {
    if (!echo) return;
    const roundS = Math.max(0, nowS - echo[0] - echo[1]);
    // An echo from before this page was loaded says nothing.
    if (roundS < 3) this.roundS = this.roundS ? this.roundS + (roundS - this.roundS) * 0.1 : roundS;
  }
}
