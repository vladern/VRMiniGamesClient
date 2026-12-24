import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, effect, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatchSession } from '../../../shared/application/match/match-session';
import { SOUND_PLAYER } from '../../../shared/di/sound-player.token';
import { QUICK_EMOTES } from './room-social-panel.constants';

@Component({
  selector: 'vrmg-room-social-panel',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './room-social-panel.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './room-social-panel.component.scss',
})
export class RoomSocialPanelComponent {
  /** Friends on the same side have no wins against each other. */
  readonly isCoop = input(false);
  readonly mp = inject(MatchSession);
  private readonly sound = inject(SOUND_PLAYER);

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
