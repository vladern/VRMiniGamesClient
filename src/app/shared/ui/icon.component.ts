import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type IconName =
  | 'play' | 'pause' | 'users' | 'user' | 'vr' | 'screen' | 'phone' | 'bot' | 'globe'
  | 'gamepad' | 'trophy' | 'plus' | 'close' | 'sound' | 'sound-off';

@Component({
  selector: 'vrmg-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    @switch (name()) {
      @case ('play') { <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/> }
      @case ('pause') { <path d="M9 6v12M15 6v12"/> }
      @case ('users') { <circle cx="9" cy="8" r="3.5"/> <path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/> <path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.1.7 3.5 2.8 3.5 5.7"/> }
      @case ('user') { <circle cx="12" cy="8" r="4"/> <path d="M4.5 20.5c0-4 3.3-6.5 7.5-6.5s7.5 2.5 7.5 6.5"/> }
      @case ('vr') { <path d="M3 9.5A2.5 2.5 0 0 1 5.5 7h13A2.5 2.5 0 0 1 21 9.5v5a2.5 2.5 0 0 1-2.5 2.5h-3l-2-2.5h-3l-2 2.5h-3A2.5 2.5 0 0 1 3 14.5z"/> }
      @case ('screen') { <rect x="3" y="4" width="18" height="12" rx="2"/> <path d="M8 20h8M12 16v4"/> }
      @case ('phone') { <rect x="7" y="2.5" width="10" height="19" rx="2"/> <path d="M11 18h2"/> }
      @case ('bot') { <rect x="4" y="8" width="16" height="12" rx="3"/> <path d="M12 4v4M9 14h.01M15 14h.01"/> }
      @case ('globe') { <circle cx="12" cy="12" r="9"/> <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/> }
      @case ('gamepad') { <path d="M6 8h12a4 4 0 0 1 4 4v1a4 4 0 0 1-7 2.6L14 14h-4l-1 1.6A4 4 0 0 1 2 13v-1a4 4 0 0 1 4-4z"/> <path d="M7 11v3M5.5 12.5h3M16 12h.01M18 13.5h.01"/> }
      @case ('trophy') { <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/> }
      @case ('plus') { <path d="M12 5v14M5 12h14"/> }
      @case ('close') { <path d="M6 6l12 12M18 6 6 18"/> }
      @case ('sound') { <path d="M11 5 6 9H3v6h3l5 4z"/> <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/> }
      @case ('sound-off') { <path d="M11 5 6 9H3v6h3l5 4z"/> <path d="M16 9.5l5 5M21 9.5l-5 5"/> }
    }
  </svg>`,
  styles: [':host { display: contents; }'],
})
export class IconComponent {
  readonly name = input.required<IconName>();
}
