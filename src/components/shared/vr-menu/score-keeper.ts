import type { MenuHost } from './vr-menu.types';

/** The "save score" button of the end card: one run is saved once. */
export class ScoreKeeper {
  private state: 'idle' | 'busy' | 'saved' | 'failed' = 'idle';
  private place: number | null = null;
  /** Tells an answer that belongs to an earlier run. */
  private run = 0;

  constructor(private readonly host: Pick<MenuHost, 'save' | 'canSave'>) {}

  reset(): void {
    this.state = 'idle';
    this.place = null;
    this.run += 1;
  }

  /** Null when the button must not be there. */
  button(name: string | null): { label: string; isOff: boolean } | null {
    const { host, place } = this;
    if (!host.save || (this.state === 'idle' && host.canSave?.() === false)) return null;
    switch (this.state) {
      case 'busy':
        return { label: 'Saving...', isOff: true };
      case 'saved':
        return { label: `Saved as ${name ?? 'guest'}${place ? ` · World #${place}` : ''}`, isOff: true };
      case 'failed':
        return { label: 'Not saved. Try again', isOff: false };
      case 'idle':
        return { label: name ? `Save score as ${name}` : 'Save score', isOff: false };
    }
  }

  async save(): Promise<void> {
    const { host, run } = this;
    if (!host.save || this.state === 'busy' || this.state === 'saved') return;
    this.state = 'busy';
    const place = await host.save().catch(() => false as const);
    if (run !== this.run) return;
    this.state = place === false ? 'failed' : 'saved';
    this.place = place === false ? null : place;
  }
}
