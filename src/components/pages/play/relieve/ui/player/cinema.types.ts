import type { BenchReport } from '../../domain/bench.types';
import type { HatName, PersonName } from '../../domain/company/company.types';
import type { FrameLayout } from '../../domain/film/frame-layout.types';
import type { PictureSettings } from '../../domain/film/picture-settings.types';
import type { DepthEstimator } from '../../domain/ports/depth-estimator.port';
import type { KeptDepth } from '../../domain/ports/kept-depth.port';
import type { QualityChoice } from '../../domain/quality/quality.types';
import type { Loading } from '../../domain/watched/loading-card.types';
import type { Preparation } from '../../domain/watched/preparation.types';
import type { ReelPhase } from './film/reel.types';

export interface CinemaState {
  phase: ReelPhase;
  /** Whether it plays, or will as soon as it can. */
  wantsPlay: boolean;
  /** Seconds. */
  position: number;
  duration: number;
  isInHeadset: boolean;
  /** Seconds the viewer has been waiting for more film. */
  waited: number;
  /** How far the AI is from being here, or null if there is none on its way. */
  loading: Loading | null;
  /** How far the depth is from being ready, or null if there is nothing to wait for. */
  preparation: Preparation | null;
  /** What the film waits for, if it is the others in the room. */
  others: string;
}

export interface CinemaOptions {
  picture: PictureSettings;
  quality: QualityChoice;
  /** A headset or a phone, which can take less. */
  isLightDevice: boolean;
  /** Null when this browser can't run the AI. */
  newDepth: (() => DepthEstimator) | null;
  keptDepth: KeptDepth;
}

export interface CinemaEvents {
  onState(state: CinemaState): void;
  /** Changed from inside the headset. */
  onPicture(picture: PictureSettings): void;
  onNextCaptions(): void;
  /** Takes the subtitles off, or puts them on again. */
  onToggleCaptions(): void;
  onPerson(person: PersonName): void;
  onHat(hat: HatName): void;
  /** Turns the microphone on or off. Rejects with words for the viewer. */
  onMic(): Promise<void>;
  /** The film can't go on. */
  onBroken(message: string): void;
  onDepthLost(message: string): void;
  /** The film turned out to be 3D already. */
  onLayout(layout: FrameLayout): void;
  onReport(report: BenchReport): void;
}
