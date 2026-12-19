import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RoomChatMessage } from '../../domain/room/match.types';
import { angularReactivity } from '../../infrastructure/reactivity/angular-reactivity';
import { MatchChat } from './match-chat';

const fromGuest = (id: string): RoomChatMessage => ({
  id,
  senderRole: 'guest',
  senderName: 'Bob',
  text: `Message ${id}`,
  kind: 'chat',
  createdAt: 0,
});

describe('MatchChat', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('ignores empty texts and cuts long ones', () => {
    const chat = new MatchChat(angularReactivity);
    expect(chat.write('host', 'Alice', '   ', 'chat')).toBeNull();
    expect(chat.write('host', 'Alice', 'a'.repeat(300), 'chat')?.text).toHaveLength(120);
    expect(chat.messages()).toHaveLength(1);
  });

  it('shows a message once even if it arrives over several channels', () => {
    const chat = new MatchChat(angularReactivity);
    chat.receive(fromGuest('1'), 'host');
    chat.receive(fromGuest('1'), 'host');
    expect(chat.messages()).toHaveLength(1);
    expect(chat.opponentReaction()?.text).toBe('Message 1');
    expect(chat.myReaction()).toBeNull();
  });

  it('keeps the last 40 messages and resends the last 15 of its own', () => {
    const chat = new MatchChat(angularReactivity);
    for (let i = 0; i < 50; i++) chat.write('host', 'Alice', `Text ${i}`, 'chat');
    expect(chat.messages()).toHaveLength(40);
    expect(chat.recentOwn).toHaveLength(15);
    expect(chat.recentOwn.at(-1)?.text).toBe('Text 49');
  });

  it('gives each reaction its full time, even right after another one', () => {
    const chat = new MatchChat(angularReactivity);
    chat.receive(fromGuest('1'), 'host');
    vi.advanceTimersByTime(3000);
    chat.receive(fromGuest('2'), 'host');
    vi.advanceTimersByTime(3000);
    expect(chat.opponentReaction()?.id).toBe('2');
    vi.advanceTimersByTime(1500);
    expect(chat.opponentReaction()).toBeNull();
  });
});
