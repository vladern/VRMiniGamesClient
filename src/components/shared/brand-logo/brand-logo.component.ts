import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BrandMarkComponent } from '../brand-mark/brand-mark.component';

/** The cat, the name and the name in katakana. Its size is the font size of the element around it. */
@Component({
  selector: 'vrmg-brand-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BrandMarkComponent],
  templateUrl: './brand-logo.component.html',
  styleUrl: './brand-logo.component.scss',
})
export class BrandLogoComponent {
  protected readonly kana = [...'ネコボルト'];
}
