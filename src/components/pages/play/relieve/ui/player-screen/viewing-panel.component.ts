import { ChangeDetectionStrategy, Component, ElementRef, inject, input, output, viewChild } from '@angular/core';
import type { FrameLayout } from '../../domain/film/frame-layout.types';
import { RelieveSession } from '../session/relieve-session';
import { LAYOUTS, MODES, QUALITIES } from './viewing-panel.constants';

/** What the viewer has on, and how much depth they like. Everything applies without stopping the film. */
@Component({
  selector: 'vrmg-relieve-viewing-panel',
  templateUrl: './viewing-panel.component.html',
  styleUrl: './viewing-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ViewingPanelComponent {
  protected readonly session = inject(RelieveSession);
  readonly canEnter = input(false);
  readonly canCompare = input(false);
  readonly entered = output<void>();
  readonly compared = output<void>();
  readonly filled = output<void>();
  readonly layoutChosen = output<FrameLayout>();
  private readonly captionPicker = viewChild.required<ElementRef<HTMLInputElement>>('captions');
  protected readonly picture = this.session.picture;
  protected readonly modes = MODES;
  protected readonly layouts = LAYOUTS;
  protected readonly qualities = QUALITIES;

  protected valueOf({ target }: Event): string {
    return (target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected isChecked({ target }: Event): boolean {
    return (target as HTMLInputElement).checked;
  }

  protected percent(share: number): string {
    return `${Math.round(share * 100)} %`;
  }

  protected onTrack({ target }: Event): void {
    const select = target as HTMLSelectElement;
    if (select.value !== 'open') {
      this.session.track.set(Number(select.value));
      return;
    }
    select.value = String(this.session.track());
    this.captionPicker().nativeElement.click();
  }

  protected async onCaptions({ target }: Event): Promise<void> {
    const input = target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) await this.session.addCaptions(file);
    input.value = '';
  }
}
