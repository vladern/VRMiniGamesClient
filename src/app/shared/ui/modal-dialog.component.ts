import { AfterViewInit, ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Wraps the native modal `<dialog>`: focus trapping, Esc and focus restoration come from the browser.
 * The parent renders it while open and removes it on `closed`.
 * Content marked with `data-autofocus` receives the initial focus.
 */
@Component({
  selector: 'vrmg-modal-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      role="dialog"
      aria-modal="true"
      class="vm-root vm-dialog"
      [attr.aria-labelledby]="labelledBy()"
      [style.width]="width()"
      (close)="closed.emit()"
      (mousedown)="onMouseDown($event)"
      (keydown)="$event.stopPropagation()"
    >
      <ng-content />
    </dialog>
  `,
})
export class ModalDialogComponent implements AfterViewInit {
  readonly labelledBy = input.required<string>();
  readonly width = input('480px');
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  ngAfterViewInit(): void {
    const el = this.dialog().nativeElement;
    el.showModal();
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }

  close(): void {
    this.dialog().nativeElement.close();
  }

  /** The dialog has no padding, so a press that targets it directly landed on the backdrop. */
  protected onMouseDown(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.close();
  }
}
