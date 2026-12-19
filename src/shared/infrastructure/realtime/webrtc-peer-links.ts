import type { PeerLink, PeerLinkEvents, PeerLinks } from '../../domain/ports/peer-links.port';
import { WebRtcPeerLink } from './webrtc-peer-link';

export class WebRtcPeerLinks implements PeerLinks {
  isSupported(): boolean {
    return typeof RTCPeerConnection !== 'undefined';
  }

  create(events: PeerLinkEvents): PeerLink {
    return new WebRtcPeerLink(events);
  }
}
