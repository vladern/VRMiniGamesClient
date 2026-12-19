/** The server answered and refused the request, so it is reachable and retrying won't help. */
export class ServerRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServerRejectedError';
  }
}
