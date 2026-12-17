import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { SoundService } from './core/infrastructure/sound.service';

@Component({
  selector: 'vrmg-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <header class="topbar">
      <div class="topbar-inner">
        <a routerLink="/" class="brand mono">
          <span class="dot"></span>
          VR<span class="accent">MiniGames</span>
        </a>
        <nav class="nav">
          <a routerLink="/" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">Hub</a>
          <a routerLink="/play/tetris" routerLinkActive="active">Neon Tetris</a>
          <a routerLink="/play/pong" routerLinkActive="active">Cyber Pong</a>
          <a routerLink="/play/a-blast" routerLinkActive="active">A-Blast</a>
          <div class="audio-controls">
            <button
              type="button"
              class="audio-pill mono"
              [class.on]="sound.musicEnabled()"
              (click)="onToggleMusic($event)"
            >
              {{ sound.musicEnabled() ? '♪ Music ON' : '♪ Music OFF' }}
            </button>
            <button
              type="button"
              class="audio-pill mono"
              [class.on]="sound.sfxEnabled()"
              (click)="onToggleSfx($event)"
            >
              {{ sound.sfxEnabled() ? 'SFX ON' : 'SFX OFF' }}
            </button>
          </div>
          <a href="https://github.com/vladern/VRMiniGameServer" target="_blank" rel="noopener noreferrer" class="ext mono">
            Server Repo ↗
          </a>
        </nav>
      </div>
    </header>
    <main>
      <router-outlet></router-outlet>
    </main>
  `,
  styles: [`
    .topbar { position: sticky; top: 0; z-index: 20; background: rgba(9, 10, 16, 0.84); backdrop-filter: blur(12px); border-bottom: 1px solid var(--border-subtle); }
    .topbar-inner { max-width: 1040px; margin: 0 auto; padding: 0.85rem 1.25rem; display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
    .brand { display: inline-flex; align-items: center; gap: 0.5rem; font-weight: 700; font-size: 1rem; letter-spacing: 0.04em; }
    .dot { width: 10px; height: 10px; border-radius: 50%; background: var(--neon-cyan); box-shadow: 0 0 12px var(--neon-cyan); }
    .accent { color: var(--neon-cyan); }
    .nav { display: flex; gap: 0.85rem; align-items: center; font-size: 0.9rem; flex-wrap: wrap; }
    .nav a { color: var(--text-muted); transition: color 0.15s ease; }
    .nav a:hover, .nav a.active { color: var(--text-primary); }
    .nav a.active { color: var(--neon-cyan); font-weight: 600; }
    .audio-controls { display: inline-flex; gap: 0.4rem; align-items: center; }
    .audio-pill { background: rgba(255, 255, 255, 0.04); color: var(--text-muted); border: 1px solid var(--border-subtle); border-radius: 999px; padding: 0.25rem 0.65rem; font-size: 0.74rem; cursor: pointer; transition: border-color 0.15s ease, color 0.15s ease, background-color 0.15s ease; }
    .audio-pill.on { color: var(--neon-cyan); border-color: rgba(0, 245, 212, 0.45); background: rgba(0, 245, 212, 0.1); }
    @media (hover: hover) {
      .audio-pill:hover { border-color: rgba(255, 255, 255, 0.28); color: var(--text-primary); }
      .audio-pill.on:hover { border-color: var(--neon-cyan); }
    }
    .ext { font-size: 0.8rem; color: var(--neon-pink) !important; }
    @media (max-width: 680px) {
      .topbar-inner { padding: 0.45rem 0.75rem; gap: 0.45rem; }
      .nav { gap: 0.5rem; font-size: 0.78rem; }
      .audio-pill { padding: 0.2rem 0.5rem; font-size: 0.68rem; }
      .ext { display: none; }
    }
  `],
})
export class AppComponent {
  readonly sound = inject(SoundService);

  onToggleMusic(event: Event): void {
    this.sound.toggleMusic();
    (event.currentTarget as HTMLElement | null)?.blur();
  }

  onToggleSfx(event: Event): void {
    this.sound.toggleSfx();
    (event.currentTarget as HTMLElement | null)?.blur();
  }
}
