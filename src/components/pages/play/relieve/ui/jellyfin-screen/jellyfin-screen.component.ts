import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { LibrarySession } from '../session/library-session';
import { ConnectServerComponent } from './connect-server.component';
import { LibraryBrowserComponent } from './library-browser.component';

/** The films of the viewer's own server, once it is connected. */
@Component({
  selector: 'vrmg-relieve-jellyfin',
  imports: [ConnectServerComponent, LibraryBrowserComponent],
  templateUrl: './jellyfin-screen.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JellyfinScreenComponent {
  protected readonly library = inject(LibrarySession);
  readonly closed = output<void>();
  readonly opened = output<void>();
}
