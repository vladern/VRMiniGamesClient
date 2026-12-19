import { type Signal, signal } from '@angular/core';

/** A signal that shows a value for a moment and then goes back to its idle value. */
export class FlashSignal<T> {
  private readonly current;
  private timer: ReturnType<typeof setTimeout> | null = null;
  readonly value: Signal<T>;

  constructor(private readonly idle: T) {
    this.current = signal<T>(idle);
    this.value = this.current.asReadonly();
  }

  show(value: T, durationMs: number): void {
    this.current.set(value);
    this.stopTimer();
    this.timer = setTimeout(() => this.current.set(this.idle), durationMs);
  }

  clear(): void {
    this.stopTimer();
    this.current.set(this.idle);
  }

  private stopTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
}
