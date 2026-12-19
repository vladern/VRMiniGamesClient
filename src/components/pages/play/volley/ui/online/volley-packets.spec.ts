import { describe, expect, it } from 'vitest';
import { PongEngine } from '../../domain/pong.engine';
import { TablePongEngine } from '../../domain/table-pong.engine';
import { applyGuestPacket, applyHostPacket, guestPacket, hostPacket } from './volley-packets';

describe('volley packets', () => {
  const player = () => ({ table: new TablePongEngine('2p'), court: new PongEngine('2p') });

  it('shows the guest the host match from the other end', () => {
    const host = player();
    const guest = player();
    for (let i = 0; i < 90; i++) host.table.step(1 / 60, { p1Right: true });
    expect(applyHostPacket(hostPacket(host.table, host.court), guest.table, guest.court)).toEqual({
      table: true,
      court: true,
    });
    expect(guest.table.getState().p2X).toBeCloseTo(-host.table.getState().p1X);
    expect(guest.table.getState().ballZ).toBeCloseTo(-host.table.getState().ballZ);
  });

  it('turns the guest paddle around for the host', () => {
    const host = player();
    const guest = player();
    for (let i = 0; i < 30; i++) guest.table.stepLocalPaddle(1 / 60, { p1Right: true });
    guest.court.setP2Y(100);
    applyGuestPacket(guestPacket(guest.table, guest.court), host.table, host.court);
    for (let i = 0; i < 60; i++) host.table.step(1 / 60, {});
    expect(guest.table.getState().p1X).toBeGreaterThan(0);
    expect(host.table.getState().p2X).toBeCloseTo(-guest.table.getState().p1X, 2);
    expect(host.court.getState().p2Y).toBe(100);
  });

  it('ignores packets without a match', () => {
    const { table, court } = player();
    expect(applyHostPacket({}, table, court)).toEqual({ table: false, court: false });
  });
});
