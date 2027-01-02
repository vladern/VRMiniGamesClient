import { describe, expect, it, vi } from 'vitest';
import { deviceProfile } from './device-profile';
import type { JellyfinClient } from './jellyfin-client';
import type { JellyfinPlayback } from './jellyfin.types';
import { playableFilm } from './playable-film';
import { toLibraryItem } from './to-library-item';

const client = () => {
  const post = vi.fn(() => Promise.resolve());
  const remove = vi.fn(() => Promise.resolve());
  return { post, remove, fake: { address: 'https://films.test', deviceId: 'device', post, delete: remove, signedUrl: (path: string, query = {}) => `https://films.test${path}?${new URLSearchParams(query).toString()}` } as unknown as JellyfinClient };
};
const never = (): Promise<JellyfinPlayback> => Promise.reject(new Error('Nobody should ask again'));
const video = { Index: 0, Type: 'Video', Width: 1920, Height: 1080 };

describe('playableFilm', () => {
  it('plays the original when the browser can', () => {
    const film = playableFilm(client().fake, 'film', { PlaySessionId: 's', MediaSources: [{ Id: 'm', SupportsDirectPlay: true, TranscodingUrl: '/no', MediaStreams: [video] }] }, never);
    expect(film.isConverted).toBe(false);
    expect(film.readApart).toBeNull();
    expect(film.url).toContain('/Videos/film/stream?static=true&mediaSourceId=m');
    expect(film.layout).toBe('mono');
  });

  it('takes the converted one otherwise, and knows the 3D the server knows', () => {
    const film = playableFilm(client().fake, 'film', { MediaSources: [{ Id: 'm', Video3DFormat: 'HalfTopAndBottom', TranscodingUrl: '/videos/film/master.m3u8?a=1' }] }, never);
    expect(film).toMatchObject({ isConverted: true, url: 'https://films.test/videos/film/master.m3u8?a=1', layout: 'over-under' });
  });

  it('explains it when there is no way', () => {
    expect(() => playableFilm(client().fake, 'film', { MediaSources: [] }, never)).toThrow(/converting videos is allowed/);
  });

  it('offers only the subtitles that are text, with the usual one chosen', () => {
    const streams = [video, { Index: 2, Type: 'Subtitle', DisplayTitle: 'Images' }, { Index: 3, Type: 'Subtitle', DisplayTitle: 'English', IsTextSubtitleStream: true }];
    const film = playableFilm(client().fake, 'film', { MediaSources: [{ Id: 'm', SupportsDirectPlay: true, DefaultSubtitleStreamIndex: 3, MediaStreams: streams }] }, never);
    expect(film.captions.map(({ name }) => name)).toEqual(['English']);
    expect(film.captions[0].url).toContain('/Videos/film/m/Subtitles/3/0/Stream.vtt');
    expect(film.chosen).toBe(0);
  });

  it('reads ahead in a conversion of its own, and ends only that one', async () => {
    const { fake, post, remove } = client();
    const converted = (session: string): JellyfinPlayback => ({ PlaySessionId: session, MediaSources: [{ Id: 'm', TranscodingUrl: `/videos/film/master.m3u8?PlaySessionId=${session}` }] });
    const film = playableFilm(fake, 'film', converted('watched'), () => Promise.resolve(converted('ahead')));
    const reading = await film.readApart!();
    expect(film.url).toContain('PlaySessionId=watched');
    expect(reading.url).toBe('https://films.test/videos/film/master.m3u8?PlaySessionId=ahead');
    reading.keep();
    expect(post).toHaveBeenCalledWith('/Sessions/Playing/Ping?playSessionId=ahead');
    reading.close();
    expect(remove).toHaveBeenCalledWith('/Videos/ActiveEncodings', { deviceId: 'device', playSessionId: 'ahead' });
  });

  it('tells the server how far it is', () => {
    const { fake, post } = client();
    playableFilm(fake, 'film', { PlaySessionId: 's', MediaSources: [{ Id: 'm', SupportsDirectPlay: true }] }, never).report('progress', 12.5, true);
    expect(post).toHaveBeenCalledWith('/Sessions/Playing/Progress', expect.objectContaining({ ItemId: 'film', PlaySessionId: 's', PositionTicks: 125_000_000, IsPaused: true, PlayMethod: 'DirectPlay' }), false);
  });
});

describe('toLibraryItem', () => {
  it('names an episode after its series', () => {
    const item = toLibraryItem({ Id: 'e', Name: 'Pilot', Type: 'Episode', SeriesName: 'Harbour', ParentIndexNumber: 1, IndexNumber: 2, RunTimeTicks: 6e9, UserData: { PlaybackPositionTicks: 1e9 } }, () => 'x');
    expect(item).toMatchObject({ kind: 'episode', title: 'Harbour: Pilot', detail: 'S01 E02', duration: 600, position: 100, picture: '' });
  });
});

describe('deviceProfile', () => {
  it('only declares what the browser plays, and limits a headset to 1080p', () => {
    const profile = JSON.stringify(deviceProfile((type) => type.includes('avc1') || type.includes('mp4a.40.2'), true));
    expect(profile).toContain('"VideoCodec":"h264","AudioCodec":"aac"');
    expect(profile).not.toContain('hevc');
    expect(profile).toContain('"Value":"1920"');
  });
});
