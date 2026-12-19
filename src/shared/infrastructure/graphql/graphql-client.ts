import { ServerRejectedError } from '../../domain/server-rejected.error';

const TIMEOUT_MS = 3500;
const ATTEMPTS_PER_ENDPOINT = 2;

/** Sends GraphQL operations, trying each endpoint in order until one answers. */
export class GraphqlClient {
  constructor(
    private readonly endpoints: () => string[],
    private readonly onReachable: () => void
  ) {}

  async request<T>(query: string, variables?: Record<string, unknown>, token?: string | null): Promise<T> {
    let lastError: unknown;
    for (const url of this.endpoints()) {
      for (let attempt = 0; attempt < ATTEMPTS_PER_ENDPOINT; attempt++) {
        try {
          const data = await this.postOnce<T>(url, query, variables, token);
          this.onReachable();
          return data;
        } catch (err) {
          lastError = err;
          if (err instanceof ServerRejectedError) throw err;
          if (!isTransient(err)) break;
        }
      }
    }
    throw lastError ?? new Error('Network error');
  }

  private async postOnce<T>(
    url: string,
    query: string,
    variables?: Record<string, unknown>,
    token?: string | null
  ): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { data?: T; errors?: Array<{ message: string }> };
      if (json.errors?.length) throw new ServerRejectedError(json.errors[0].message);
      if (!json.data) throw new Error('Empty GraphQL response');
      return json.data;
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Timeouts, HTTP errors and network failures are worth a second attempt. */
function isTransient(err: unknown): boolean {
  if (!(err instanceof Error)) return true;
  return err.message.startsWith('HTTP') || err.name === 'AbortError' || err.message.toLowerCase().includes('fetch');
}
