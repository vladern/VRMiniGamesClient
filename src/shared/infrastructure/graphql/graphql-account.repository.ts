import type { AccountRepository, AccountSession } from '../../domain/ports/account-repository.port';
import type { GraphqlClient } from './graphql-client';

export class GraphqlAccountRepository implements AccountRepository {
  constructor(private readonly client: GraphqlClient) {}

  async register(username: string, password: string): Promise<AccountSession> {
    const data = await this.client.request<{ register: AccountSession }>(
      `mutation($input: RegisterInput!) {
        register(input: $input) { token user { id username email } }
      }`,
      { input: { username, password } }
    );
    return data.register;
  }

  async login(username: string, password: string): Promise<AccountSession> {
    const data = await this.client.request<{ login: AccountSession }>(
      `mutation($input: LoginInput!) {
        login(input: $input) { token user { id username email } }
      }`,
      { input: { username, password } }
    );
    return data.login;
  }
}
