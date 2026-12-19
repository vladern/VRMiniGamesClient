/** Timeouts, HTTP errors and network failures are worth a second attempt. */
export function isTransient(err: unknown): boolean {
  if (!(err instanceof Error)) return true;
  return err.message.startsWith('HTTP') || err.name === 'AbortError' || err.message.toLowerCase().includes('fetch');
}
