import { describe, expect, it } from 'vitest';
import { connectionAdvice, connectionChecks } from './connection-checks';
import { homeNetworks, isHomeHost } from './home-network';
import { isSafeAddress, serverAddress } from './server-address';

describe('serverAddress', () => {
  it.each([
    ['films.example.com', 'https://films.example.com'],
    [' https://films.example.com/ ', 'https://films.example.com'],
    ['https://films.example.com/jellyfin/web/index.html#/home', 'https://films.example.com/jellyfin'],
    ['http://192.168.1.10:8096/web/', 'http://192.168.1.10:8096'],
    ['192.168.1.10', 'http://192.168.1.10:8096'],
    ['192.168.1.10:9000/web/', 'http://192.168.1.10:9000'],
    ['jellyfin.local', 'http://jellyfin.local:8096'],
    ['', ''],
    ['not an address', ''],
  ])('reads %s', (typed, address) => expect(serverAddress(typed)).toBe(address));

  it('tells the ones a browser would block', () => {
    expect(isSafeAddress('https://films.example.com')).toBe(true);
    expect(isSafeAddress('http://localhost:8096')).toBe(true);
    expect(isSafeAddress('http://192.168.1.10:8096')).toBe(true);
    expect(isSafeAddress('http://films.example.com')).toBe(false);
  });
});

describe('home network', () => {
  it('tells the addresses at home from the others', () => {
    for (const host of ['10.1.2.3', '192.168.0.5', '172.16.0.1', '172.31.9.9', 'nas.local']) expect(isHomeHost(host)).toBe(true);
    for (const host of ['172.32.0.1', '8.8.8.8', '192.168.1.5.example.com', 'local', 'films.example.com']) expect(isHomeHost(host)).toBe(false);
  });

  it('looks first where the page or the last server are, and in no network twice', () => {
    const networks = homeNetworks(['192.168.7.20', 'nekovolt.example.com', '192.168.1.4', 'nas.local']);
    expect(networks[0][0]).toBe('http://192.168.7.1:8096');
    expect(networks[1].at(-1)).toBe('http://192.168.1.254:8096');
    expect(new Set(networks.flat()).size).toBe(networks.flat().length);
  });
});

describe('connection checks', () => {
  it('has advice for every problem, and none when all is well', () => {
    expect(connectionAdvice('ok')).toBe('');
    for (const result of ['invalid', 'unsafe', 'denied', 'unreachable', 'blocked', 'not-jellyfin'] as const) {
      expect(connectionAdvice(result)).not.toBe('');
      expect(Object.values(connectionChecks(result))).toContain(false);
    }
  });
});
