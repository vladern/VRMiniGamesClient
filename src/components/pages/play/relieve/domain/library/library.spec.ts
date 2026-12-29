import { describe, expect, it } from 'vitest';
import { connectionAdvice, connectionChecks } from './connection-checks';
import { isSafeAddress, serverAddress } from './server-address';

describe('serverAddress', () => {
  it.each([
    ['films.example.com', 'https://films.example.com'],
    [' https://films.example.com/ ', 'https://films.example.com'],
    ['https://films.example.com/jellyfin/web/index.html#/home', 'https://films.example.com/jellyfin'],
    ['http://192.168.1.10:8096/web/', 'http://192.168.1.10:8096'],
    ['', ''],
    ['not an address', ''],
  ])('reads %s', (typed, address) => expect(serverAddress(typed)).toBe(address));

  it('tells the ones a browser would block', () => {
    expect(isSafeAddress('https://films.example.com')).toBe(true);
    expect(isSafeAddress('http://localhost:8096')).toBe(true);
    expect(isSafeAddress('http://192.168.1.10:8096')).toBe(false);
  });
});

describe('connection checks', () => {
  it('has advice for every problem, and none when all is well', () => {
    expect(connectionAdvice('ok')).toBe('');
    for (const result of ['invalid', 'unsafe', 'unreachable', 'blocked', 'not-jellyfin'] as const) {
      expect(connectionAdvice(result)).not.toBe('');
      expect(Object.values(connectionChecks(result))).toContain(false);
    }
  });
});
