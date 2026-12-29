import type { LibraryItem, LibraryKind } from '../../domain/library/library.types';
import type { JellyfinItem } from './jellyfin.types';

/** Jellyfin counts time in ten millionths of a second. */
export const TICKS = 10_000_000;
const KINDS: Record<string, LibraryKind> = { Movie: 'film', Video: 'film', MusicVideo: 'film', Trailer: 'film', Episode: 'episode', Series: 'series' };
const two = (value: number): string => String(value).padStart(2, '0');

export function toLibraryItem(item: JellyfinItem, pictureUrl: (id: string, tag: string) => string): LibraryItem {
  const kind = KINDS[item.Type] ?? 'folder';
  const isEpisode = kind === 'episode';
  const number = item.IndexNumber === undefined ? '' : `S${two(item.ParentIndexNumber ?? 1)} E${two(item.IndexNumber)}`;
  const tag = item.ImageTags?.['Primary'];
  const picture = tag ? pictureUrl(item.Id, tag) : item.SeriesId && item.SeriesPrimaryImageTag ? pictureUrl(item.SeriesId, item.SeriesPrimaryImageTag) : '';
  return {
    id: item.Id,
    kind,
    title: isEpisode && item.SeriesName ? `${item.SeriesName}: ${item.Name}` : item.Name,
    detail: isEpisode ? number : String(item.ProductionYear ?? ''),
    picture,
    position: (item.UserData?.PlaybackPositionTicks ?? 0) / TICKS,
    duration: (item.RunTimeTicks ?? 0) / TICKS,
    isWatched: item.UserData?.Played ?? false,
    collection: item.CollectionType ?? '',
  };
}
