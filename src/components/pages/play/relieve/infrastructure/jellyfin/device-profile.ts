/** Two codecs named in one type ask the browser for both at once. */
const VIDEO = { h264: 'avc1.640029', hevc: 'hvc1.1.6.L120.90', av1: 'av01.0.08M.08', vp9: 'vp09.00.40.08' } as const;
const AUDIO = { aac: 'mp4a.40.2', mp3: 'mp4a.69', ac3: 'ac-3', eac3: 'ec-3', flac: 'flac', opus: 'opus' } as const;
const MAX_BITRATE = { light: 25_000_000, full: 80_000_000 };
const MAX_WIDTH = { light: 1920, full: 3840 };

/** Tells Jellyfin what this browser plays as it is. The server converts the rest, without anybody choosing anything. */
export function deviceProfile(canPlay: (type: string) => boolean, isLightDevice: boolean): object {
  const device = isLightDevice ? 'light' : 'full';
  const known = (codecs: Record<string, string>, container: string, names: string[]): string => names.filter((name) => canPlay(`video/${container}; codecs="${codecs[name]}"`)).join(',');
  const width = String(MAX_WIDTH[device]);
  return {
    Name: 'Volt Cinema',
    MaxStreamingBitrate: MAX_BITRATE[device],
    MaxStaticBitrate: MAX_BITRATE[device],
    DirectPlayProfiles: [
      { Type: 'Video', Container: 'mp4,m4v,mov', VideoCodec: known(VIDEO, 'mp4', ['h264', 'hevc', 'av1', 'vp9']), AudioCodec: known(AUDIO, 'mp4', ['aac', 'mp3', 'ac3', 'eac3', 'flac', 'opus']) },
      { Type: 'Video', Container: 'webm', VideoCodec: ['vp8', ...known(VIDEO, 'webm', ['vp9', 'av1']).split(',')].filter(Boolean).join(','), AudioCodec: 'opus,vorbis' },
    ],
    TranscodingProfiles: [{ Type: 'Video', Container: 'ts', VideoCodec: 'h264', AudioCodec: 'aac', Protocol: 'hls', Context: 'Streaming', MaxAudioChannels: '2', MinSegments: 2 }],
    CodecProfiles: [{ Type: 'Video', Conditions: [{ Condition: 'LessThanEqual', Property: 'Width', Value: width, IsRequired: false }, { Condition: 'LessThanEqual', Property: 'VideoBitDepth', Value: '10', IsRequired: false }] }],
    // The rest of the subtitles are drawn by the app, over the 3D.
    SubtitleProfiles: [{ Format: 'vtt', Method: 'External' }],
  };
}
