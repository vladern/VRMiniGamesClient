import type { FrameLayout } from '../../domain/film/frame-layout.types';
import { detectLayout } from '../../domain/film/detect-layout';
import type { PlayableFilm, SecondReading } from '../../domain/ports/media-server.port';
import type { JellyfinClient } from './jellyfin-client';
import type { JellyfinPlayback, JellyfinSource } from './jellyfin.types';
import { TICKS } from './to-library-item';

const LAYOUTS: Record<string, FrameLayout> = { HalfSideBySide: 'side-by-side', FullSideBySide: 'side-by-side', HalfTopAndBottom: 'over-under', FullTopAndBottom: 'over-under' };
const PATHS = { playing: '/Sessions/Playing', progress: '/Sessions/Playing/Progress', stopped: '/Sessions/Playing/Stopped' } as const;

/** What the server offers for a film, ready for the player. */
export function playableFilm(client: JellyfinClient, itemId: string, answer: JellyfinPlayback, askAgain: () => Promise<JellyfinPlayback>): PlayableFilm {
  const { PlaySessionId = '' } = answer;
  const source = sourceOf(answer);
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
    readApart: isConverted ? async () => secondReading(client, await askAgain()) : null,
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

function sourceOf({ MediaSources }: JellyfinPlayback): JellyfinSource {
  const source = MediaSources?.find((option) => option.SupportsDirectPlay) ?? MediaSources?.find((option) => option.TranscodingUrl);
  if (!source) throw new Error("The server can't send this video in a way the browser can play. Check in Jellyfin that converting videos is allowed for your account.");
  return source;
}

/** Every answer of the server has a session of its own, and every session a conversion. */
function secondReading(client: JellyfinClient, answer: JellyfinPlayback): SecondReading {
  const { PlaySessionId: playSessionId = '' } = answer;
  const { deviceId } = client;
  return {
    url: client.address + sourceOf(answer).TranscodingUrl,
    keep: () => void client.post(`/Sessions/Playing/Ping?${new URLSearchParams({ playSessionId })}`).catch(() => undefined),
    // Left alone, the server gives up by itself a minute later.
    close: () => void client.delete('/Videos/ActiveEncodings', { deviceId, playSessionId }).catch(() => undefined),
  };
}

function layoutOf({ Video3DFormat, Name = '', MediaStreams }: JellyfinSource): FrameLayout {
  const known = Video3DFormat && LAYOUTS[Video3DFormat];
  if (known) return known;
  const { Width: width = 0, Height: height = 0 } = MediaStreams?.find(({ Type }) => Type === 'Video') ?? {};
  return detectLayout({ name: Name, width, height, likeness: { across: [], down: [] } });
}
