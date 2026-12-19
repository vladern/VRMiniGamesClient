import type { ArcadeOverview, OverviewRepository } from '../../domain/ports/overview-repository.port';
import type { GraphqlClient } from './graphql-client';

export class GraphqlOverviewRepository implements OverviewRepository {
  constructor(private readonly client: GraphqlClient) {}

  fetch(): Promise<ArcadeOverview> {
    return this.client.request<ArcadeOverview>(
      `query {
        games { id slug title description category players controls accentColor }
        rooms { id gameId hostName guestName status hostScore guestScore createdAt updatedAt }
      }`
    );
  }
}
