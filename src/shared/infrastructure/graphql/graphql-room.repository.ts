import type { RoomRepository } from '../../domain/ports/room-repository.port';
import type { GraphqlClient } from './graphql-client';
import type { MatchRoom, RoomRole, RoomStatus } from '../../domain/room/room.types';

const FULL_ROOM =
  'id gameId hostName guestName status hostScore guestScore hostState guestState hostSignal guestSignal createdAt updatedAt';

export class GraphqlRoomRepository implements RoomRepository {
  constructor(private readonly client: GraphqlClient) {}

  async create(gameId: string, hostName: string): Promise<MatchRoom> {
    const data = await this.client.request<{ createRoom: MatchRoom }>(
      `mutation($gameId: ID!, $hostName: String!) {
        createRoom(gameId: $gameId, hostName: $hostName) {
          id gameId hostName guestName status hostScore guestScore createdAt
        }
      }`,
      { gameId, hostName }
    );
    return data.createRoom;
  }

  async join(roomId: string, guestName: string): Promise<MatchRoom> {
    const data = await this.client.request<{ joinRoom: MatchRoom }>(
      `mutation($roomId: ID!, $guestName: String!) {
        joinRoom(roomId: $roomId, guestName: $guestName) { ${FULL_ROOM} }
      }`,
      { roomId, guestName }
    );
    return data.joinRoom;
  }

  async find(roomId: string): Promise<MatchRoom | null> {
    const data = await this.client.request<{ room: MatchRoom | null }>(
      `query($roomId: ID!) { room(roomId: $roomId) { ${FULL_ROOM} } }`,
      { roomId }
    );
    return data.room;
  }

  async syncState(
    roomId: string,
    role: RoomRole,
    stateJson: string,
    score?: number,
    status?: RoomStatus
  ): Promise<MatchRoom> {
    const data = await this.client.request<{ syncRoomState: MatchRoom }>(
      `mutation($roomId: ID!, $role: String!, $stateJson: String!, $score: Int, $status: String) {
        syncRoomState(roomId: $roomId, role: $role, stateJson: $stateJson, score: $score, status: $status) { ${FULL_ROOM} }
      }`,
      { roomId, role, stateJson, score, status }
    );
    return data.syncRoomState;
  }

  async postSignal(roomId: string, role: RoomRole, signalJson: string): Promise<MatchRoom> {
    const data = await this.client.request<{ postRoomSignal: MatchRoom }>(
      `mutation($roomId: ID!, $role: String!, $signalJson: String!) {
        postRoomSignal(roomId: $roomId, role: $role, signalJson: $signalJson) { id hostSignal guestSignal updatedAt }
      }`,
      { roomId, role, signalJson }
    );
    return data.postRoomSignal;
  }

  async close(roomId: string): Promise<void> {
    await this.client.request<{ closeRoom: boolean }>(`mutation($roomId: ID!) { closeRoom(roomId: $roomId) }`, {
      roomId,
    });
  }
}
