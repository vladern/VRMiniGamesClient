import type { Loading } from '../../../domain/watched/loading-card.types';

/** How far the download of the AI is. Not every server tells how big it is. */
export const loadingOf = (loaded: number, total: number): Loading => ({ share: total > 0 ? loaded / total : null });
