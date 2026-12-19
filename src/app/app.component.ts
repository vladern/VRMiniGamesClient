import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AppShellComponent } from '../layout/app-shell/app-shell.component';

@Component({
  selector: 'vrmg-root',
  imports: [AppShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.component.html',
})
export class AppComponent {}
