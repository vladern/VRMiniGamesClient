import type { FrameLayout } from '../../domain/film/frame-layout.types';
import { detectLayout } from '../../domain/film/detect-layout';
import type { PlayableFilm } from '../../domain/ports/media-server.port';
import type { JellyfinClient } from './jellyfin-client';
import type { JellyfinPlayback, JellyfinSource } from './jellyfin.types';
import { TICKS } from './to-library-item';

const LAYOUTS: Record<string, FrameLayout> = { HalfSideBySide: 'side-by-side', FullSideBySide: 'side-by-side', HalfTopAndBottom: 'over-under', FullTopAndBottom: 'over-under' };
const PATHS = { playing: '/Sessions/Playing', progress: '/Sessions/Playing/Progress', stopped: '/Sessions/Playing/Stopped' } as const;

/** What the server offers for a film, ready for the player. */
export function playableFilm(client: JellyfinClient, itemId: string, { MediaSources, PlaySessionId = '' }: JellyfinPlayback): PlayableFilm {
  const source = MediaSources?.find((option) => option.SupportsDirectPlay) ?? MediaSources?.find((option) => option.TranscodingUrl);
  if (!source) throw new Error("The server can't send this video in a way the browser can play. Check in Jellyfin that converting videos is allowed for your account.");
  const isConverted = !source.SupportsDirectPlay;
  const streams = source.MediaStreams ?? [];
  const texts = streams.filter(({ Type, IsTextSubtitleStream }) => Type === 'Subtitle' && IsTextSubtitleStream);
  const url = isConverted
    ? client.address + source.TranscodingUrl
    : client.signedUrl(`/Videos/${itemId}/stream`, { static: true, mediaSourceId: source.Id, deviceId: client.deviceId, playSessionId: PlaySessionId, ...(source.ETag && { tag: source.ETag }) });
  return {
    url,
    isConverted,
    layout: layoutOf(source),
    captions: texts.map(({ Index, DisplayTitle, Language }) => ({
      name: DisplayTitle ?? Language ?? `Subtitles ${Index}`,
      url: client.signedUrl(`/Videos/${itemId}/${source.Id}/Subtitles/${Index}/0/Stream.vtt`),
    })),
    chosen: texts.findIndex(({ Index }) => Index === source.DefaultSubtitleStreamIndex),
    report: (moment, position, isPaused) => {
      const body = {
        ItemId: itemId, MediaSourceId: source.Id, PlaySessionId, PositionTicks: Math.round(position * TICKS),
        ...(moment !== 'stopped' && { CanSeek: true, IsPaused: isPaused, PlayMethod: isConverted ? 'Transcode' : 'DirectPlay' }),
      };
      // Losing one report changes nothing: another comes in ten seconds.
      void client.post(PATHS[moment], body, moment === 'stopped').catch(() => undefined);
    },
  };
}

function layoutOf({ Video3DFormat, Name = '', MediaStreams }: JellyfinSource): FrameLayout {
  const known = Video3DFormat && LAYOUTS[Video3DFormat];
  if (known) return known;
  const { Width: width = 0, Height: height = 0 } = MediaStreams?.find(({ Type }) => Type === 'Video') ?? {};
  return detectLayout({ name: Name, width, height, acrossLikeness: [], downLikeness: [] });
}
