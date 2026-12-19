import { copyInviteLink } from '../../../shared/utils/invite-link';
import { FlashSignal } from '../flash-signal/flash-signal';

const COPIED_MS = 2000;

/** The invite link of a room and its short "Copied!" state. */
export class InviteLink {
  private readonly flash = new FlashSignal(false);
  readonly copied = this.flash.value;

  constructor(
    private readonly path: string,
    private readonly roomId: () => string | null,
    private readonly extraParams: Record<string, string> = {}
  ) {}

  async copy(): Promise<void> {
    const room = this.roomId();
    if (room && (await copyInviteLink(this.path, { room, role: 'guest', ...this.extraParams }))) {
      this.flash.show(true, COPIED_MS);
    }
  }

  clear(): void {
    this.flash.clear();
  }
}
