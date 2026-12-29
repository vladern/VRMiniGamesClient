import type { PartyLine } from '../../domain/ports/film-rooms.port';
import { ParcelJoiner } from '../../domain/together/parcel-joiner';
import { cutParcel, packParcel } from '../../domain/together/parcels';
import type { Parcel, Talk } from '../../domain/together/together.types';
import { FULL_BYTES, ICE, ICE_TIMEOUT_MS, LOW_BYTES, PIECE_BYTES } from './webrtc-line.constants';

/** Two channels straight to the other person: one for the film, and one for what can't wait behind it. */
export class WebRtcLine implements PartyLine {
  onTalk: (talk: Talk) => void = (talk) => this.early.push(() => this.onTalk(talk));
  onParcel: (parcel: Parcel) => void = (parcel) => this.early.push(() => this.onParcel(parcel));
  onClose: () => void = () => undefined;
  /** Resolves when both channels are open, and rejects if they never will. */
  readonly opened: Promise<void>;
  private readonly connection = new RTCPeerConnection(ICE);
  // Agreed beforehand, so neither side has to wait for the other to announce them.
  private readonly talk = this.connection.createDataChannel('talk', { negotiated: true, id: 0 });
  private readonly film = this.connection.createDataChannel('film', { negotiated: true, id: 1 });
  private readonly joiner = new ParcelJoiner();
  /** What arrived before anybody listened. */
  private readonly early: (() => void)[] = [];
  private isClosed = false;

  constructor() {
    const { connection, talk, film } = this;
    film.binaryType = 'arraybuffer';
    film.bufferedAmountLowThreshold = LOW_BYTES;
    talk.onmessage = ({ data }: MessageEvent<string>) => this.onTalk(JSON.parse(data) as Talk);
    film.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      const parcel = this.joiner.add(new Uint8Array(data));
      if (parcel) this.onParcel(parcel);
    };
    for (const channel of [talk, film]) channel.addEventListener('close', () => this.close());
    connection.addEventListener('connectionstatechange', () => {
      if (connection.connectionState === 'failed') this.close();
    });
    this.opened = new Promise((resolve, reject) => {
      const check = (): void => {
        if (talk.readyState === 'open' && film.readyState === 'open') resolve();
      };
      for (const channel of [talk, film]) {
        channel.addEventListener('open', check);
        channel.addEventListener('close', () => reject(new Error('closed')));
      }
    });
    // Whoever doesn't wait for it doesn't care.
    this.opened.catch(() => undefined);
  }

  async offer(): Promise<string> {
    await this.connection.setLocalDescription(await this.connection.createOffer());
    return this.description();
  }

  async answer(offer: string): Promise<string> {
    await this.connection.setRemoteDescription({ type: 'offer', sdp: offer });
    await this.connection.setLocalDescription(await this.connection.createAnswer());
    return this.description();
  }

  async accept(answer: string): Promise<void> {
    await this.connection.setRemoteDescription({ type: 'answer', sdp: answer });
  }

  /** Hands over what arrived while nobody listened. */
  listen(): void {
    for (const hand of this.early.splice(0)) hand();
  }

  say(talk: Talk): void {
    if (this.talk.readyState === 'open') this.talk.send(JSON.stringify(talk));
  }

  sendParcel(parcel: Parcel): void {
    for (const piece of cutParcel(packParcel(parcel), PIECE_BYTES)) this.film.send(piece);
  }

  drained(): Promise<void> {
    const { film } = this;
    if (this.isClosed) return Promise.reject(new Error('closed'));
    if (film.bufferedAmount < FULL_BYTES) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const done = (act: () => void) => () => {
        film.removeEventListener('bufferedamountlow', onLow);
        film.removeEventListener('close', onEnd);
        act();
      };
      const onLow = done(resolve);
      const onEnd = done(() => reject(new Error('closed')));
      film.addEventListener('bufferedamountlow', onLow);
      film.addEventListener('close', onEnd);
    });
  }

  close(): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.connection.close();
    this.onClose();
  }

  /** What the other side needs to connect, with every address found in a moment. */
  private async description(): Promise<string> {
    const { connection } = this;
    if (connection.iceGatheringState !== 'complete') {
      await new Promise<void>((resolve) => {
        const timer = setTimeout(resolve, ICE_TIMEOUT_MS);
        connection.addEventListener('icegatheringstatechange', () => {
          if (connection.iceGatheringState !== 'complete') return;
          clearTimeout(timer);
          resolve();
        });
      });
    }
    return connection.localDescription!.sdp;
  }
}
