import type { ConnectionResult, NearbySearch } from '../../domain/library/connection.types';
import type { LibraryHome, LibraryItem, LibraryPage } from '../../domain/library/library.types';
import { isHomeHost } from '../../domain/library/home-network';
import { isSafeAddress, serverAddress } from '../../domain/library/server-address';
import type { MediaServer, PlayableFilm, QuickCode } from '../../domain/ports/media-server.port';
import { deviceProfile } from './device-profile';
import { findServers } from './find-servers';
import { JellyfinClient } from './jellyfin-client';
import type { JellyfinInfo, JellyfinItem, JellyfinItems, JellyfinLogin, JellyfinPlayback, JellyfinQuickConnect } from './jellyfin.types';
import { localNetworkPermission } from './local-network-permission';
import { playableFilm } from './playable-film';
import { ServerError } from './server-error';
import { TICKS, toLibraryItem } from './to-library-item';

const PAGE = 60;
const FILMS = 'Movie,Video,MusicVideo';
const PICTURE_HEIGHT = 360;
/** Long, as the browser may be asking the viewer to allow the local network. */
const PATIENCE_MS = 15_000;

export class JellyfinServer implements MediaServer {
  private readonly client = new JellyfinClient();

  constructor(private readonly isLightDevice: boolean) {}

  get address(): string {
    return this.client.address;
  }

  get isSignedIn(): boolean {
    return this.client.isSignedIn;
  }

  find(stop: AbortSignal): Promise<NearbySearch> {
    const last = this.address ? [new URL(this.address).hostname] : [];
    return findServers([...last, location.hostname], stop);
  }

  async check(typed: string): Promise<ConnectionResult> {
    const address = serverAddress(typed);
    if (!address) return 'invalid';
    if (!isSafeAddress(address)) return 'unsafe';
    const url = `${address}/System/Info/Public`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(PATIENCE_MS) });
      const info = (await response.json().catch(() => null)) as JellyfinInfo | null;
      if (!info?.Version) return 'not-jellyfin';
    } catch (error) {
      if (isHomeHost(new URL(address).hostname) && (await localNetworkPermission()) === 'denied') return 'denied';
      if (error instanceof DOMException && error.name === 'TimeoutError') return 'unreachable';
      // The browser doesn't say why. If it gets there without reading the answer, what is missing is the permission.
      return fetch(url, { mode: 'no-cors', signal: AbortSignal.timeout(PATIENCE_MS) }).then(() => 'blocked' as const, () => 'unreachable' as const);
    }
    if (address !== this.client.address) this.client.use({ address, token: '', userId: '' });
    return 'ok';
  }

  async askForCode(): Promise<QuickCode | null> {
    try {
      const { Code, Secret } = await this.client.post<JellyfinQuickConnect>('/QuickConnect/Initiate');
      return { code: Code, secret: Secret };
    } catch (error) {
      if (error instanceof ServerError && error.status === 401) return null;
      throw error;
    }
  }

  async redeem(secret: string): Promise<'waiting' | 'expired' | 'done'> {
    try {
      const { Authenticated } = await this.client.get<JellyfinQuickConnect>('/QuickConnect/Connect', { secret });
      if (!Authenticated) return 'waiting';
    } catch (error) {
      if (error instanceof ServerError && error.status === 404) return 'expired';
      throw error;
    }
    this.enter(await this.client.post<JellyfinLogin>('/Users/AuthenticateWithQuickConnect', { Secret: secret }));
    return 'done';
  }

  async signIn(name: string, password: string): Promise<void> {
    try {
      this.enter(await this.client.post<JellyfinLogin>('/Users/AuthenticateByName', { Username: name, Pw: password }));
    } catch (error) {
      throw error instanceof ServerError && error.status === 401 ? new Error('The name or the password is not right.') : error;
    }
  }

  async signOut(): Promise<void> {
    const leaving = this.client.post('/Sessions/Logout', undefined, true).catch(() => undefined);
    this.client.forget();
    await leaving;
  }

  async home(): Promise<LibraryHome> {
    const { userId } = this.client;
    const common = { userId, limit: 12, enableImageTypes: 'Primary' };
    const [resumable, next, folders] = await Promise.all([
      this.client.get<JellyfinItems>('/UserItems/Resume', { ...common, mediaTypes: 'Video' }),
      this.client.get<JellyfinItems>('/Shows/NextUp', { ...common, enableResumable: false }),
      this.client.get<JellyfinItems>('/UserViews', { userId }),
    ]);
    // There is nothing to see in a library of music or books.
    const views = folders.Items.filter(({ CollectionType }) => !['music', 'books', 'playlists', 'livetv'].includes(CollectionType ?? ''));
    return { resumable: this.items(resumable.Items), next: this.items(next.Items), folders: this.items(views) };
  }

  async open({ id, kind, collection }: LibraryItem, start: number): Promise<LibraryPage> {
    const { userId } = this.client;
    if (kind === 'series') return this.page(await this.client.get<JellyfinItems>(`/Shows/${id}/Episodes`, { userId, startIndex: start, limit: PAGE }));
    const inside: Record<string, string | boolean> = collection === 'movies' ? { recursive: true, includeItemTypes: 'Movie' } : collection === 'tvshows' ? { recursive: true, includeItemTypes: 'Series' } : {};
    return this.page(await this.client.get<JellyfinItems>('/Items', { userId, parentId: id, sortBy: 'IsFolder,SortName', startIndex: start, limit: PAGE, ...inside }));
  }

  async search(text: string): Promise<LibraryPage> {
    return this.page(await this.client.get<JellyfinItems>('/Items', { userId: this.client.userId, searchTerm: text, recursive: true, includeItemTypes: `${FILMS},Series,Episode`, limit: PAGE }));
  }

  async play({ id, position }: LibraryItem): Promise<PlayableFilm> {
    const probe = document.createElement('video');
    const DeviceProfile = deviceProfile((type) => probe.canPlayType(type) !== '', this.isLightDevice);
    const ask = (): Promise<JellyfinPlayback> => this.client.post<JellyfinPlayback>(`/Items/${id}/PlaybackInfo`, {
      UserId: this.client.userId, StartTimeTicks: Math.round(position * TICKS), SubtitleStreamIndex: -1, DeviceProfile,
    });
    return playableFilm(this.client, id, await ask(), ask);
  }

  private enter({ AccessToken, User }: JellyfinLogin): void {
    this.client.use({ token: AccessToken, userId: User.Id });
  }

  private page({ Items, TotalRecordCount }: JellyfinItems): LibraryPage {
    return { items: this.items(Items), total: TotalRecordCount };
  }

  private items(items: JellyfinItem[]): LibraryItem[] {
    return items.map((item) => toLibraryItem(item, (id, tag) => this.client.url(`/Items/${id}/Images/Primary`, { fillHeight: PICTURE_HEIGHT, quality: 85, tag })));
  }
}
