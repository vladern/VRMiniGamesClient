import type { LoadingCard, Wait } from './loading-card.types';
import { timeToWait } from './time-to-wait';

const percentOf = (share: number): number => Math.floor(Math.min(1, Math.max(0, share)) * 100);

/** What to show to somebody who can't watch yet, or null if there is nothing to wait for. */
export function loadingCard({ phase, wantsPlay, loading, preparation, others }: Wait): LoadingCard | null {
  if (phase === 'preparing') return arriving(loading?.share, loading !== null);
  if (preparation) {
    return {
      title: 'Making your film 3D',
      percent: percentOf(preparation.share),
      time: timeToWait(preparation.secondsLeft),
      note: wantsPlay ? 'It starts by itself when it’s ready.' : 'Press play now and it starts when it’s ready.',
      canStart: true,
    };
  }
  return others ? { title: others, percent: null, time: '', note: 'The film starts when everybody is ready.', canStart: true } : null;
}

/** Before the film can be made 3D, the AI has to be here. */
function arriving(share: number | null | undefined, hasAi: boolean): LoadingCard {
  const wait = { time: '', canStart: false };
  if (!hasAi) return { ...wait, title: 'Opening…', percent: null, note: '' };
  // After the download it still has to start, without telling how far it is.
  if (share == null || share >= 1) return { ...wait, title: 'Starting the 3D', percent: null, note: 'This takes a few seconds.' };
  return { ...wait, title: 'Downloading the 3D engine', percent: percentOf(share), note: 'Only the first time. After this it stays on your device.' };
}
