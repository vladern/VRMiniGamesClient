import { InjectionToken, type Provider, isDevMode } from '@angular/core';
import { environment } from '../environments/environment';
import { PlayerAuthenticator } from '../shared/application/account/player-authenticator';
import { PlayerRegistrar } from '../shared/application/account/player-registrar';
import { PlayerSession } from '../shared/application/account/player-session';
import { ArcadeState } from '../shared/application/arcade-state';
import { MatchSession } from '../shared/application/match/match-session';
import { OverviewSynchronizer } from '../shared/application/overview/overview-synchronizer';
import { RoomCloser } from '../shared/application/rooms/room-closer';
import { RoomCreator } from '../shared/application/rooms/room-creator';
import { RoomFinder } from '../shared/application/rooms/room-finder';
import { RoomJoiner } from '../shared/application/rooms/room-joiner';
import { RoomSynchronizer } from '../shared/application/rooms/room-synchronizer';
import { BestScoreFinder } from '../shared/application/scores/best-score-finder';
import { LeaderboardFinder } from '../shared/application/scores/leaderboard-finder';
import { ScoreSubmitter } from '../shared/application/scores/score-submitter';
import { PLAYER_MEMORY } from '../shared/di/player-memory.token';
import { ROOM_REPOSITORY } from '../shared/di/room-repository.token';
import { SITE_URL } from '../shared/di/site-url.token';
import { SOUND_PLAYER } from '../shared/di/sound-player.token';
import type { Reactivity } from '../shared/domain/ports/reactivity.port';
import { WebAudioSoundPlayer } from '../shared/infrastructure/audio/web-audio-sound-player';
import { GraphqlAccountRepository } from '../shared/infrastructure/graphql/graphql-account.repository';
import { GraphqlClient } from '../shared/infrastructure/graphql/graphql-client';
import { GraphqlOverviewRepository } from '../shared/infrastructure/graphql/graphql-overview.repository';
import { GraphqlRoomRepository } from '../shared/infrastructure/graphql/graphql-room.repository';
import { GraphqlScoreRepository } from '../shared/infrastructure/graphql/graphql-score.repository';
import { angularReactivity } from '../shared/infrastructure/reactivity/angular-reactivity';
import { BroadcastTabChannels } from '../shared/infrastructure/realtime/broadcast-tab-channels';
import { WebRtcPeerLinks } from '../shared/infrastructure/realtime/webrtc-peer-links';
import { LocalPlayerMemory } from '../shared/infrastructure/storage/local-player-memory.storage';
import { LocalScoresStorage } from '../shared/infrastructure/storage/local-scores.storage';
import { LocalSessionStorage } from '../shared/infrastructure/storage/local-session.storage';
import type { ArcadeContainer } from './arcade-container.types';

/** With `ng serve` the local server goes first, through the proxy, so a headset or a phone in the same network reaches it too. */
function graphqlEndpoints(): string[] {
  return isDevMode() ? [environment.localGraphqlUrl, environment.graphqlUrl] : [environment.graphqlUrl];
}

/** Wires every shared use case to its adapters. The only place that knows both sides. */
export function createArcadeContainer(reactivity: Reactivity = angularReactivity) {
  const sessionStorage = new LocalSessionStorage();
  const playerMemory = new LocalPlayerMemory();
  const state = new ArcadeState(reactivity, sessionStorage.load(), playerMemory.name());
  const client = new GraphqlClient(graphqlEndpoints, () => state.serverStatus.set('online'));

  const accounts = new GraphqlAccountRepository(client);
  const rooms = new GraphqlRoomRepository(client);
  const scores = new GraphqlScoreRepository(client);
  const localScores = new LocalScoresStorage();

  const playerSession = new PlayerSession(state, sessionStorage);
  const playerAuthenticator = new PlayerAuthenticator(accounts, playerSession, state);
  const leaderboardFinder = new LeaderboardFinder(scores, localScores, state);
  const roomCreator = new RoomCreator(rooms, state);
  const roomJoiner = new RoomJoiner(rooms, state);
  const roomFinder = new RoomFinder(rooms, state);

  return {
    state,
    playerMemory,
    playerSession,
    playerAuthenticator,
    playerRegistrar: new PlayerRegistrar(accounts, playerAuthenticator, playerSession, state),
    overviewSynchronizer: new OverviewSynchronizer(new GraphqlOverviewRepository(client), state),
    leaderboardFinder,
    bestScoreFinder: new BestScoreFinder(leaderboardFinder),
    scoreSubmitter: new ScoreSubmitter(scores, localScores, state),
    roomRepository: rooms,
    roomCreator,
    roomJoiner,
    roomFinder,
    roomCloser: new RoomCloser(rooms, state),
    matchSession: new MatchSession({
      reactivity,
      state,
      roomCreator,
      roomJoiner,
      roomFinder,
      roomSynchronizer: new RoomSynchronizer(rooms),
      tabChannels: new BroadcastTabChannels(),
      peerLinks: new WebRtcPeerLinks(),
    }),
  };
}

const ARCADE_CONTAINER = new InjectionToken<ArcadeContainer>('ARCADE_CONTAINER');

/** Use case classes double as their own injection tokens, so components ask for them by type. */
export function provideArcade(): Provider[] {
  const expose = <K extends keyof ArcadeContainer>(token: abstract new (...args: never[]) => ArcadeContainer[K], key: K) => ({
    provide: token,
    useFactory: (container: ArcadeContainer) => container[key],
    deps: [ARCADE_CONTAINER],
  });
  return [
    { provide: ARCADE_CONTAINER, useFactory: () => createArcadeContainer() },
    { provide: ROOM_REPOSITORY, useFactory: ({ roomRepository }: ArcadeContainer) => roomRepository, deps: [ARCADE_CONTAINER] },
    { provide: PLAYER_MEMORY, useFactory: ({ playerMemory }: ArcadeContainer) => playerMemory, deps: [ARCADE_CONTAINER] },
    { provide: SITE_URL, useValue: environment.siteUrl },
    { provide: SOUND_PLAYER, useFactory: () => new WebAudioSoundPlayer(angularReactivity) },
    expose(ArcadeState, 'state'),
    expose(PlayerSession, 'playerSession'),
    expose(PlayerAuthenticator, 'playerAuthenticator'),
    expose(PlayerRegistrar, 'playerRegistrar'),
    expose(OverviewSynchronizer, 'overviewSynchronizer'),
    expose(LeaderboardFinder, 'leaderboardFinder'),
    expose(BestScoreFinder, 'bestScoreFinder'),
    expose(ScoreSubmitter, 'scoreSubmitter'),
    expose(RoomCreator, 'roomCreator'),
    expose(RoomJoiner, 'roomJoiner'),
    expose(RoomCloser, 'roomCloser'),
    expose(MatchSession, 'matchSession'),
  ];
}
