import type { PeerLink, PeerLinkEvents, PeerLinks } from '../../domain/ports/peer-links.port';
import type { MatchPacket } from '../../domain/room/match';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
};
/** Candidates found by then are enough on most networks, and players are waiting. */
const ICE_TIMEOUT_MS = 1200;

export class WebRtcPeerLinks implements PeerLinks {
  isSupported(): boolean {
    return typeof RTCPeerConnection !== 'undefined';
  }

  create(events: PeerLinkEvents): PeerLink {
    return new WebRtcPeerLink(events);
  }
}

class WebRtcPeerLink implements PeerLink {
  private readonly connection = new RTCPeerConnection(ICE_CONFIG);
  private dataChannel: RTCDataChannel | null = null;

  constructor(private readonly events: PeerLinkEvents) {}

  async createOffer(): Promise<string | null> {
    this.bind(this.connection.createDataChannel('vrmg-sync', { ordered: false, maxRetransmits: 0 }));
    await this.connection.setLocalDescription(await this.connection.createOffer());
    return this.localSignal();
  }

  async answerOffer(offerSignal: string): Promise<string | null> {
    this.connection.ondatachannel = (ev) => this.bind(ev.channel);
    await this.connection.setRemoteDescription(JSON.parse(offerSignal) as RTCSessionDescriptionInit);
    await this.connection.setLocalDescription(await this.connection.createAnswer());
    return this.localSignal();
  }

  async acceptAnswer(answerSignal: string): Promise<void> {
    const description = JSON.parse(answerSignal) as RTCSessionDescriptionInit;
    if (this.connection.signalingState === 'have-local-offer') {
      await this.connection.setRemoteDescription(description);
    }
  }

  send(packet: MatchPacket): void {
    if (this.dataChannel?.readyState === 'open') this.dataChannel.send(JSON.stringify(packet));
  }

  close(): void {
    this.dataChannel?.close();
    this.dataChannel = null;
    this.connection.close();
  }

  private bind(channel: RTCDataChannel): void {
    this.dataChannel = channel;
    channel.onopen = () => this.events.onOpen();
    channel.onmessage = (ev: MessageEvent<string>) => {
      try {
        this.events.onPacket(JSON.parse(ev.data) as MatchPacket);
      } catch {
        // ignore bad packet
      }
    };
    channel.onclose = () => this.events.onClose();
  }

  private async localSignal(): Promise<string | null> {
    await this.waitForIce();
    return this.connection.localDescription ? JSON.stringify(this.connection.localDescription) : null;
  }

  private waitForIce(): Promise<void> {
    const pc = this.connection;
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const finish = () => {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') finish();
      };
      const timer = setTimeout(finish, ICE_TIMEOUT_MS);
      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }
}
