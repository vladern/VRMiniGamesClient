import { ChangeDetectionStrategy, Component } from '@angular/core';

/** The Nekovolt cat. Its size is the font size of the element around it. */
@Component({
  selector: 'vrmg-brand-mark',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './brand-mark.component.html',
  styleUrl: './brand-mark.component.scss',
})
export class BrandMarkComponent {}
