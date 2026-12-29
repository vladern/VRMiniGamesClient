import type { Voice } from '../../domain/company/company.types';
import type { Microphone } from '../../domain/ports/microphone.port';

/** The microphone, without the film that comes out of the speakers. */
export class BrowserMicrophone implements Microphone {
  private track: MediaStreamTrack | null = null;

  async open(): Promise<Voice> {
    this.close();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      [this.track] = stream.getAudioTracks();
      return this.track;
    } catch (error) {
      const isRefused = error instanceof DOMException && error.name === 'NotAllowedError';
      throw new Error(isRefused ? 'The browser has no permission to use the microphone. Allow it on the page and try again.' : "The microphone doesn't work or there isn't one.", { cause: error });
    }
  }

  close(): void {
    this.track?.stop();
    this.track = null;
  }
}
