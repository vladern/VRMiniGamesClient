import { bossSpec } from '../../domain/ablast-bosses';
import { ATTACK_HINT } from '../../domain/ablast-bosses.constants';
import { waveSpecFor } from '../../domain/ablast-waves';
import { weaponSpec } from '../../domain/ablast-weapons';
import type { AblastEnemyType, AblastEvent, AblastState } from '../../domain/ablast.types';
import { SECTORS } from '../scene/ablast-sectors.constants';
import type { Announcement } from './ablast-announcer.types';

const DANGER = '#ff4d6d';
const DIVE_HINT: Partial<Record<AblastEnemyType, string>> = { hopper: 'IT LEAPS!', weaver: 'IT LEAPS!', spitter: 'IT LEAPS!', nurse: 'IT LEAPS!', bomb: 'BOMB COMING!' };

/** Titles and short hints of the visor, each on screen for a while. */
export class AblastAnnouncer {
  private current: { text: Announcement; left: number } | null = null;
  private tip: { text: string; left: number } | null = null;

  get message(): Announcement | null {
    return this.current?.text ?? null;
  }

  get hint(): string | null {
    return this.tip?.text ?? null;
  }

  startRun(): void {
    this.tip = null;
    this.announce(SECTORS[0].name, 'SECTOR 1', SECTORS[0].accent, 3);
  }

  step(dt: number): void {
    if (this.current && (this.current.left -= dt) <= 0) this.current = null;
    if (this.tip && (this.tip.left -= dt) <= 0) this.tip = null;
  }

  react(events: AblastEvent[], state: AblastState): void {
    const isJump = events.some((event) => event.type === 'sector-change');
    for (const event of events) {
      if (event.type === 'wave-clear') {
        // Sector jumps and bosses have their own announcements.
        if (!isJump) this.announceWave(state);
      } else if (event.type === 'sector-change') {
        const { name, accent } = SECTORS[state.sector];
        this.announce(name, `JUMPING TO SECTOR ${state.sector + 1}`, accent, 4.5);
      } else if (event.type === 'finale') {
        this.announce('HIVE MOTHER DESTROYED', 'THE SWARM IS FALLING', '#ffb703', 4);
      } else if (event.type === 'pickup' && event.weapon) {
        const { label, color } = weaponSpec(event.weapon);
        this.announce(label, 'WEAPON ONLINE', color, 1.1);
      } else if (event.type === 'dive') {
        this.tip ??= { text: DIVE_HINT[event.enemyType ?? 'diver'] ?? 'DIVER!', left: 0.8 };
      } else if (event.type === 'gun-webbed') {
        this.tip = event.gun === 'desktop' ? { text: 'GUN STUCK', left: 1.3 } : { text: 'GUN STUCK: SHOOT THE WEB OFF IT', left: 2 };
      } else if (event.type === 'deflector-break') {
        this.tip = { text: 'DEFLECTOR EMPTY: LOWER IT', left: 1.8 };
      } else if (event.type === 'boss-attack' && event.attack) {
        const text = ATTACK_HINT[event.attack];
        if (text) this.tip = { text, left: 1.3 };
      } else if (event.enemyType) {
        this.announceBoss(event.type, event.enemyType);
      }
    }
  }

  private announceWave({ wave, maxWaves, sector }: AblastState): void {
    if (waveSpecFor(wave, maxWaves).kind !== 'normal') return;
    this.announce(`WAVE ${wave}`, 'SHIELD RECHARGED', SECTORS[sector].accent, 1.4);
  }

  private announceBoss(type: AblastEvent['type'], boss: AblastEnemyType): void {
    const name = bossSpec(boss)?.name;
    if (type === 'boss-intro') {
      this.announce(name ?? '', 'WARNING: BOSS INCOMING', DANGER, 2.6);
      // Still there once the title is gone.
      this.tip = { text: 'PURPLE SHOTS: DODGE, OR DEFLECT THEM', left: 5.5 };
    }
    if (type === 'boss-phase') {
      const sub = boss === 'warden' ? 'SHIELD UP: BREAK THE NODES' : 'FASTER ATTACKS';
      this.announce(`${name} IS ANGRY`, sub, DANGER, 1.6);
    }
  }

  private announce(title: string, sub: string, color: string, seconds: number): void {
    this.current = { text: { title, sub, color }, left: seconds };
  }
}
