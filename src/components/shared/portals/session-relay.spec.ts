import { describe, expect, it, vi } from 'vitest';
import type { RelaySession, RelaySource } from './portals.types';
import { SessionRelay } from './session-relay';

function fakeSession() {
  const target = new EventTarget();
  const ended = vi.fn(async () => void target.dispatchEvent(new Event('end')));
  const session = {
    addEventListener: (type: string, listener: EventListener) => target.addEventListener(type, listener),
    removeEventListener: (type: string, listener: EventListener) => target.removeEventListener(type, listener),
    end: ended,
  } as unknown as RelaySession;
  return { session, ended, target };
}

function setUp() {
  const fake = fakeSession();
  const requested = vi.fn(async () => fake.session);
  const offered = vi.fn(async () => fake.session);
  const source: RelaySource = { requestSession: requested, offerSession: offered };
  return { ...fake, requested, offered, source, relay: new SessionRelay(source) };
}

describe('SessionRelay', () => {
  it('gives the next game the session that the last one believes ended', async () => {
    const { source, relay, requested, ended, target } = setUp();
    const session = await source.requestSession('immersive-vr');
    const onEnd = vi.fn();
    const onSelect = vi.fn();
    session.addEventListener('end', onEnd);
    session.addEventListener('select', onSelect);

    expect(relay.keep(session)).toBe(true);
    await session.end();
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(ended).not.toHaveBeenCalled();
    target.dispatchEvent(new Event('select'));
    expect(onSelect).not.toHaveBeenCalled();

    expect(await source.requestSession('immersive-vr')).toBe(session);
    expect(requested).toHaveBeenCalledTimes(1);
    expect(relay.isCarrying).toBe(false);
    await session.end();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('can carry the same session again and again', async () => {
    const { source, relay, requested } = setUp();
    let session = await source.requestSession('immersive-vr');
    for (let i = 0; i < 3; i++) {
      const onEnd = vi.fn();
      session.addEventListener('end', onEnd);
      expect(relay.keep(session)).toBe(true);
      await session.end();
      expect(onEnd).toHaveBeenCalledTimes(1);
      session = await source.requestSession('immersive-vr');
    }
    expect(requested).toHaveBeenCalledTimes(1);
  });

  it('forgets the session when the player really leaves during the trip', async () => {
    const { source, relay, target, requested } = setUp();
    relay.keep(await source.requestSession('immersive-vr'));
    target.dispatchEvent(new Event('end'));
    expect(relay.isCarrying).toBe(false);
    await source.requestSession('immersive-vr');
    expect(requested).toHaveBeenCalledTimes(2);
  });

  it('ends the session for real when no game takes it', async () => {
    const { source, relay, ended } = setUp();
    relay.keep(await source.requestSession('immersive-vr'));
    await relay.drop();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it('leaves the offers of the new scene unanswered during the trip, and other modes alone', async () => {
    const { source, relay, offered, requested } = setUp();
    relay.keep(await source.requestSession('immersive-vr'));
    void source.offerSession?.('immersive-vr');
    expect(offered).not.toHaveBeenCalled();
    await source.requestSession('immersive-ar');
    expect(requested).toHaveBeenCalledTimes(2);
    expect(relay.isCarrying).toBe(true);
  });

  it('does not keep a session it never saw', () => {
    expect(setUp().relay.keep(fakeSession().session)).toBe(false);
  });

  it('tells the new game about the controllers that were already on', async () => {
    const { source, relay } = setUp();
    const session = await source.requestSession('immersive-vr');
    const hand = { handedness: 'left' };
    session.inputSources = [hand];
    const onChange = vi.fn();
    session.addEventListener('inputsourceschange', onChange);
    relay.introduceHands(session);
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ added: [hand], removed: [] }));
  });
});
