import { type BootstrapContext, bootstrapApplication } from '@angular/platform-browser';
import { AppComponent } from './app/app.component';
import { appServerConfig } from './app/app.config.server';

/** Entry point of the build step that writes the prerendered pages. Nothing here runs in production. */
const bootstrap = (context: BootstrapContext) => bootstrapApplication(AppComponent, appServerConfig, context);

export default bootstrap;
