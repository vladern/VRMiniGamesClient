import { Component, ElementRef, ViewChild, effect, inject, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MultiplayerRoomService } from '../../../shared/application/match/match-session';
import { SoundService } from '../../../shared/infrastructure/audio/web-audio-sound-player';

const QUICK_EMOTES = ['👋 Hi!', '🔥 Nice!', '😂 Haha', '😱 Close!', '💪 GG', '☕ Chill'] as const;

@Component({
  selector: 'vrmg-room-social-panel',
  standalone: true,
  imports: [FormsModule],
  template: `
    <section class="card lounge-card" aria-label="Room lounge and text chat">
      <div class="lounge-head">
        <div class="lounge-title-row">
          <span class="label mono">ROOM LOUNGE</span>
          <span class="badge mono" [class.fast]="mp.transport() === 'webrtc' || mp.transport() === 'local-tab'">
            {{ transportBadge() }}
          </span>
          <span class="series-pill mono" title="Session wins">
            {{ mp.myWins() }} - {{ mp.opponentWins() }}
          </span>
        </div>
        <span class="voice-pill mono" title="Voice chat coming in a future update">Voice soon</span>
      </div>

      <div class="emote-row" role="group" aria-label="Quick reactions">
        @for (emote of quickEmotes; track emote) {
          <button type="button" class="emote-btn mono" (click)="sendEmote(emote, $event)">
            {{ emote }}
          </button>
        }
      </div>

      <div #chatLog class="chat-log" role="log" aria-live="polite" aria-label="Room chat">
        @if (mp.messages().length === 0) {
          <p class="chat-empty">
            Say hi or tap a quick emote while you play together.
          </p>
        } @else {
          @for (msg of mp.messages(); track msg.id) {
            <div
              class="chat-msg"
              [class.mine]="msg.senderRole === mp.role()"
              [class.emote]="msg.kind === 'emote'"
            >
              <div class="msg-meta mono">
                <span class="msg-author">{{ msg.senderRole === mp.role() ? 'You' : msg.senderName }}</span>
                <span class="msg-time">{{ formatTime(msg.createdAt) }}</span>
              </div>
              <p class="msg-body">{{ msg.text }}</p>
            </div>
          }
        }
      </div>

      <form class="chat-form" (submit)="submitChat($event)">
        <input
          #chatInput
          type="text"
          [(ngModel)]="draft"
          name="roomChatDraft"
          maxlength="120"
          autocomplete="off"
          placeholder="Message friend... (Esc to play)"
          class="chat-input"
          (keydown.escape)="blurInput($event)"
        />
        <button type="submit" class="btn btn-primary btn-sm" [disabled]="!draft.trim()">Send</button>
      </form>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .lounge-card {
      padding: 0.85rem 0.95rem;
      display: flex;
      flex-direction: column;
      gap: 0.55rem;
      border: 1px solid rgba(0, 245, 212, 0.24);
      background: linear-gradient(160deg, rgba(10, 15, 32, 0.94), rgba(16, 10, 30, 0.92));
    }
    .lounge-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .lounge-title-row {
      display: flex;
      align-items: center;
      gap: 0.4rem;
      flex-wrap: wrap;
    }
    .label {
      font-size: 0.72rem;
      color: var(--neon-cyan);
      letter-spacing: 0.08em;
      font-weight: 700;
    }
    .badge,
    .series-pill,
    .voice-pill {
      font-size: 0.66rem;
      padding: 0.12rem 0.42rem;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      color: var(--text-muted);
      background: rgba(255, 255, 255, 0.04);
    }
    .badge.fast {
      color: #06d6a0;
      border-color: rgba(6, 214, 160, 0.4);
      background: rgba(6, 214, 160, 0.1);
    }
    .series-pill {
      color: var(--neon-amber);
      border-color: rgba(255, 183, 3, 0.35);
      background: rgba(255, 183, 3, 0.09);
    }
    .voice-pill {
      color: #b8c0dd;
      border-style: dashed;
    }
    .emote-row {
      display: flex;
      flex-wrap: wrap;
      gap: 0.3rem;
    }
    .emote-btn {
      background: rgba(255, 255, 255, 0.04);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: var(--text-primary);
      border-radius: 8px;
      padding: 0.22rem 0.45rem;
      font-size: 0.7rem;
      cursor: pointer;
      transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease;
    }
    .emote-btn:hover {
      border-color: var(--neon-pink);
      background: rgba(255, 46, 151, 0.14);
      transform: translateY(-1px);
    }
    .chat-log {
      --scrollbar-thumb: #00f5d4;
      --scrollbar-track: #080c18;
      scrollbar-color: var(--scrollbar-thumb) var(--scrollbar-track);
      scrollbar-width: thin;
      height: 148px;
      overflow-y: auto;
      padding: 0.45rem 0.5rem;
      border-radius: 8px;
      background: rgba(5, 8, 17, 0.85);
      border: 1px solid rgba(255, 255, 255, 0.08);
      display: flex;
      flex-direction: column;
      gap: 0.38rem;
    }
    @supports not (scrollbar-color: auto) {
      .chat-log {
        scrollbar-width: auto;
      }
      .chat-log::-webkit-scrollbar {
        width: 8px;
      }
      .chat-log::-webkit-scrollbar-thumb {
        background: var(--scrollbar-thumb);
        border-radius: 999px;
      }
      .chat-log::-webkit-scrollbar-track {
        background: var(--scrollbar-track);
      }
    }
    .chat-empty {
      margin: auto 0;
      text-align: center;
      font-size: 0.76rem;
      color: var(--text-muted);
      padding: 0.5rem;
    }
    .chat-msg {
      padding: 0.32rem 0.5rem;
      border-radius: 8px;
      background: rgba(255, 46, 151, 0.09);
      border: 1px solid rgba(255, 46, 151, 0.24);
      align-self: flex-start;
      max-width: 92%;
    }
    .chat-msg.mine {
      background: rgba(0, 245, 212, 0.09);
      border-color: rgba(0, 245, 212, 0.24);
      align-self: flex-end;
    }
    .chat-msg.emote {
      background: rgba(255, 183, 3, 0.1);
      border-color: rgba(255, 183, 3, 0.35);
    }
    .msg-meta {
      display: flex;
      justify-content: space-between;
      gap: 0.55rem;
      font-size: 0.64rem;
      color: var(--text-muted);
      margin-bottom: 0.1rem;
    }
    .msg-author {
      color: var(--neon-pink);
      font-weight: 700;
    }
    .chat-msg.mine .msg-author {
      color: var(--neon-cyan);
    }
    .msg-body {
      margin: 0;
      font-size: 0.78rem;
      line-height: 1.3;
      color: var(--text-primary);
      word-break: break-word;
    }
    .chat-form {
      display: flex;
      gap: 0.4rem;
    }
    .chat-input {
      flex: 1;
      min-width: 0;
      background: #060913;
      border: 1px solid var(--border-subtle);
      border-radius: 8px;
      padding: 0.42rem 0.6rem;
      color: var(--text-primary);
      font-size: 0.8rem;
    }
    .chat-input:focus {
      outline: none;
      border-color: var(--neon-cyan);
    }
    .btn-sm {
      padding: 0.35rem 0.68rem;
      font-size: 0.76rem;
    }
  `],
})
export class RoomSocialPanelComponent {
  readonly mp = inject(MultiplayerRoomService);
  private readonly sound = inject(SoundService);

  @ViewChild('chatLog') private chatLog?: ElementRef<HTMLDivElement>;
  @ViewChild('chatInput') private chatInput?: ElementRef<HTMLInputElement>;

  readonly quickEmotes = QUICK_EMOTES;
  draft = '';
  private lastSeenMsgId = '';

  constructor() {
    effect(() => {
      const list = this.mp.messages();
      const latest = list[list.length - 1];
      if (latest && latest.id !== this.lastSeenMsgId) {
        const isFirstLoad = this.lastSeenMsgId === '';
        this.lastSeenMsgId = latest.id;
        if (!isFirstLoad && latest.senderRole !== this.mp.role()) {
          this.sound.playSocialPing(latest.kind === 'emote');
        }
        queueMicrotask(() => {
          const el = this.chatLog?.nativeElement;
          if (el) {
            el.scrollTop = el.scrollHeight;
          }
        });
      } else if (list.length === 0) {
        this.lastSeenMsgId = '';
      }
    });
  }

  transportBadge(): string {
    switch (this.mp.transport()) {
      case 'webrtc':
        return 'P2P';
      case 'local-tab':
        return 'LOCAL TAB';
      case 'graphql':
        return 'LIVE';
      default:
        return 'IDLE';
    }
  }

  sendEmote(label: string, event?: Event): void {
    (event?.currentTarget as HTMLElement | null)?.blur();
    this.mp.sendEmote(label);
  }

  submitChat(event?: Event): void {
    event?.preventDefault();
    if (this.mp.sendChat(this.draft)) {
      this.draft = '';
    }
  }

  blurInput(event?: Event): void {
    event?.stopPropagation();
    this.chatInput?.nativeElement.blur();
  }

  formatTime(timestamp: number): string {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}
