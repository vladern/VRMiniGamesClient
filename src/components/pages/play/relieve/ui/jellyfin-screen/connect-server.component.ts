import { ChangeDetectionStrategy, Component, type OnDestroy, type OnInit, computed, inject, output, signal } from '@angular/core';
import { connectionAdvice, connectionChecks } from '../../domain/library/connection-checks';
import type { ConnectionResult, NearbySearch, NearbyServer } from '../../domain/library/connection.types';
import type { QuickCode } from '../../domain/ports/media-server.port';
import { LibrarySession } from '../session/library-session';
import type { CheckRow } from './connect-server.types';

const ASK_AGAIN_MS = 3000;

/** Finds the server, and signs in from another device so nobody types a password with the headset on. */
@Component({
  selector: 'vrmg-relieve-connect',
  templateUrl: './connect-server.component.html',
  styleUrl: './connect-server.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectServerComponent implements OnInit, OnDestroy {
  protected readonly library = inject(LibrarySession);
  readonly closed = output<void>();

  protected readonly address = signal(this.library.server.address);
  protected readonly isSearching = signal(false);
  /** Null until a search ends. */
  protected readonly nearby = signal<NearbySearch | null>(null);
  protected readonly isChecking = signal(false);
  protected readonly result = signal<ConnectionResult | null>(null);
  protected readonly quick = signal<QuickCode | null>(null);
  protected readonly usesPassword = signal(false);
  /** The server has Quick Connect turned off. */
  protected readonly hasNoCodes = signal(false);
  protected readonly isEntering = signal(false);
  protected readonly advice = computed(() => {
    const result = this.result();
    return result ? connectionAdvice(result) : '';
  });
  protected readonly checks = computed<CheckRow[]>(() => {
    const result = this.result();
    const { answers, isSafe, allowsUs } = result ? connectionChecks(result) : { answers: null, isSafe: null, allowsUs: null };
    return [
      { text: 'The server answers', isFine: answers },
      { text: 'The browser allows the connection', isFine: isSafe },
      { text: 'The video can be turned into 3D', isFine: allowsUs },
    ];
  });
  /** In two groups, as it is easier to copy. */
  protected readonly code = computed(() => this.quick()?.code.replace(/^(.{3})(.{3})$/, '$1 $2') ?? '');
  private search = new AbortController();
  private timer = 0;
  private isGone = false;

  ngOnInit(): void {
    void this.begin();
  }

  ngOnDestroy(): void {
    this.isGone = true;
    clearTimeout(this.timer);
    this.search.abort();
  }

  protected valueOf({ target }: Event): string {
    return (target as HTMLInputElement).value;
  }

  /** With only one server at home there is nothing to choose. */
  protected async find(): Promise<void> {
    this.search.abort();
    const search = (this.search = new AbortController());
    this.nearby.set(null);
    this.isSearching.set(true);
    const nearby = await this.library.server.find(search.signal);
    if (search.signal.aborted) return;
    this.isSearching.set(false);
    this.nearby.set(nearby);
    if (nearby.servers.length === 1) await this.choose(nearby.servers[0]);
  }

  protected async choose({ address }: NearbyServer): Promise<void> {
    this.address.set(address);
    await this.check();
  }

  protected async check(event?: Event): Promise<void> {
    event?.preventDefault();
    if (this.isChecking()) return;
    this.search.abort();
    this.isSearching.set(false);
    clearTimeout(this.timer);
    this.quick.set(null);
    this.result.set(null);
    this.isChecking.set(true);
    const result = await this.library.server.check(this.address());
    this.isChecking.set(false);
    if (this.isGone) return;
    this.result.set(result);
    if (result !== 'ok') return;
    this.address.set(this.library.server.address);
    await this.newCode();
  }

  protected async signIn(event: Event): Promise<void> {
    event.preventDefault();
    const form = new FormData(event.target as HTMLFormElement);
    this.isEntering.set(true);
    await this.library.ask(() => this.library.server.signIn(String(form.get('name')), String(form.get('password'))));
    this.isEntering.set(false);
  }

  /** The server of the last time, unless the router has given it another address. */
  private async begin(): Promise<void> {
    if (this.address()) await this.check();
    if (!this.isGone && this.result() !== 'ok') await this.find();
  }

  private async newCode(): Promise<void> {
    const quick = await this.library.ask(() => this.library.server.askForCode());
    if (this.isGone) return;
    this.quick.set(quick);
    this.hasNoCodes.set(!quick);
    if (quick) this.wait(quick.secret);
    else this.usesPassword.set(true);
  }

  private wait(secret: string): void {
    this.timer = window.setTimeout(() => void this.look(secret), ASK_AGAIN_MS);
  }

  private async look(secret: string): Promise<void> {
    const answer = await this.library.ask(() => this.library.server.redeem(secret));
    if (this.isGone || this.quick()?.secret !== secret || answer === 'done') return;
    if (answer === 'expired') await this.newCode();
    else this.wait(secret);
  }
}
