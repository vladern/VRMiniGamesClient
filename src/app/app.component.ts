import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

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
    .nav { display: flex; gap: 1rem; align-items: center; font-size: 0.9rem; }
    .nav a { color: var(--text-muted); transition: color 0.15s ease; }
    .nav a:hover, .nav a.active { color: var(--text-primary); }
    .nav a.active { color: var(--neon-cyan); font-weight: 600; }
    .ext { font-size: 0.8rem; color: var(--neon-pink) !important; }
  `],
})
export class AppComponent {}
