import { ChangeDetectionStrategy, Component, type OnDestroy, type OnInit, computed, inject, output, signal } from '@angular/core';
import type { LibraryItem, LibraryPage } from '../../domain/library/library.types';
import { LibrarySession } from '../session/library-session';
import { LibraryCardComponent } from './library-card.component';

const TYPING_MS = 350;

/** What there is in the server: go on with something, look around or search. */
@Component({
  selector: 'vrmg-relieve-library',
  imports: [LibraryCardComponent],
  templateUrl: './library-browser.component.html',
  styleUrl: './library-browser.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryBrowserComponent implements OnInit, OnDestroy {
  protected readonly library = inject(LibrarySession);
  readonly closed = output<void>();
  readonly opened = output<void>();

  /** The folders the viewer went into, one inside another. */
  protected readonly path = signal<LibraryItem[]>([]);
  protected readonly text = signal('');
  protected readonly page = signal<LibraryPage | null>(null);
  protected readonly isLoading = signal(false);
  protected readonly folder = computed(() => this.path().at(-1));
  protected readonly isInside = computed(() => this.path().length > 0 || this.text() !== '');
  protected readonly title = computed(() => (this.text() ? `Results for “${this.text()}”` : (this.folder()?.title ?? 'Your library')));
  private typing = 0;
  /** Answers may arrive in another order, and only the last question counts. */
  private question = 0;

  ngOnInit(): void {
    void this.load(() => this.library.refresh());
  }

  ngOnDestroy(): void {
    clearTimeout(this.typing);
    this.question++;
  }

  protected async choose(item: LibraryItem): Promise<void> {
    if (item.kind === 'folder' || item.kind === 'series') {
      this.text.set('');
      this.path.update((path) => [...path, item]);
      await this.show();
    } else if (!this.library.opening() && (await this.library.open(item))) {
      this.opened.emit();
    }
  }

  protected async back(): Promise<void> {
    if (!this.isInside()) {
      this.closed.emit();
      return;
    }
    if (this.text()) this.text.set('');
    else this.path.update((path) => path.slice(0, -1));
    await this.show();
  }

  protected onSearch({ target }: Event): void {
    const text = (target as HTMLInputElement).value.trim();
    clearTimeout(this.typing);
    this.typing = window.setTimeout(() => {
      this.text.set(text);
      void this.show();
    }, TYPING_MS);
  }

  protected async more(): Promise<void> {
    const folder = this.folder();
    const known = this.page();
    if (!folder || !known) return;
    await this.load(async (isCurrent) => {
      const next = await this.library.ask(() => this.library.server.open(folder, known.items.length));
      if (next && isCurrent()) this.page.set({ total: next.total, items: [...known.items, ...next.items] });
    });
  }

  private async show(): Promise<void> {
    this.page.set(null);
    const text = this.text();
    const folder = this.folder();
    await this.load(async (isCurrent) => {
      if (!text && !folder) return this.library.refresh();
      const page = await this.library.ask(() => (text ? this.library.server.search(text) : this.library.server.open(folder!, 0)));
      if (isCurrent()) this.page.set(page);
    });
  }

  private async load(action: (isCurrent: () => boolean) => Promise<void>): Promise<void> {
    const question = ++this.question;
    const isCurrent = (): boolean => question === this.question;
    this.isLoading.set(true);
    await action(isCurrent);
    if (isCurrent()) this.isLoading.set(false);
  }
}
