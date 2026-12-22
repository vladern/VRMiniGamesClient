import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ArcadeState } from '../../../../../../shared/application/arcade-state';

@Component({
  selector: 'vrmg-offline-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './offline-notice.component.html',
  styleUrl: './offline-notice.component.scss',
})
export class OfflineNoticeComponent {
  protected readonly state = inject(ArcadeState);
}
