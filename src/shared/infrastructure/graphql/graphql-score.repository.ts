import type { NewScore, ScoreRepository } from '../../domain/ports/score-repository.port';
import type { GraphqlClient } from './graphql-client';
import type { ScoreEntry } from '../../domain/score/score.types';

export class GraphqlScoreRepository implements ScoreRepository {
  constructor(private readonly client: GraphqlClient) {}

  async leaderboard(gameId: string, limit: number): Promise<ScoreEntry[]> {
    const data = await this.client.request<{ leaderboard: ScoreEntry[] }>(
      `query($gameId: ID!, $limit: Int) {
        leaderboard(gameId: $gameId, limit: $limit) { id gameId playerName score level createdAt }
      }`,
      { gameId, limit }
    );
    return data.leaderboard;
  }

  async submit(input: NewScore, sessionToken: string | null): Promise<ScoreEntry> {
    const data = await this.client.request<{ submitScore: ScoreEntry }>(
      `mutation($input: SubmitScoreInput!) {
        submitScore(input: $input) { id gameId playerName score level createdAt }
      }`,
      { input },
      sessionToken
    );
    return data.submitScore;
  }
}
