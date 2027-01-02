import { expect, it, vi } from 'vitest';
import type { ShotStart } from '../../../domain/film/shot.types';
import type { DepthEstimator } from '../../../domain/ports/depth-estimator.port';
import { DepthAhead } from './depth-ahead';

const FPS = 25;
const still = { seconds: 600, enoughSeconds: 120, startSeconds: 20, mapsPerSecond: 1, isGentle: true, playSpeed: { read: () => 0.8, keep: vi.fn() } };

/** A film of `length` seconds and an AI that takes `aiMs` with each frame, both on a clock of 10 ms steps. */
function setUp(length: number, aiMs: number, settings = { seconds: 20, enoughSeconds: 20, startSeconds: 10, mapsPerSecond: 5, isGentle: false, playSpeed: { read: () => 0.8, keep: vi.fn() } }, room = 5000) {
  const lead = { currentTime: 0, playbackRate: 1, paused: true, ended: false, play: () => ((lead.paused = false), Promise.resolve()), pause: () => (lead.paused = true) };
  const maps: { time: number; shot?: ShotStart | null }[] = [];
  let job: { id: number; until: number } | null = null;
  let now = 0;
  let shownFrame = -1;
  const depth = {
    ease: vi.fn(),
    get idle() { return job === null; },
    send: vi.fn((id: number) => (job = { id, until: now + aiMs })),
  } as unknown as DepthEstimator;
  const take = (): number | null => {
    const frame = Math.floor(lead.currentTime * FPS + 1e-6);
    if (frame === shownFrame) return null;
    shownFrame = frame;
    return frame / FPS;
  };
  const cutsAt: number[] = [];
  /** Like a film that comes from a server and has no picture at times. */
  const lost = { every: 0, count: 0 };
  const grab = () => (lost.every && ++lost.count % lost.every === 0 ? null : ({ time: shownFrame / FPS, close: () => undefined }) as unknown as VideoFrame);
  let seen = 0;
  const isCut = (frame: VideoFrame) => {
    const { time } = frame as unknown as { time: number };
    const before = seen;
    seen = time;
    return Promise.resolve(cutsAt.some((cut) => before < cut && cut <= time));
  };
  const ahead = new DepthAhead({ depth, lead: lead as never, take, grab, isCut, mark: () => 7, maps, room }, settings);
  const film = { time: 0, playing: false };
  const run = async (seconds: number, onStep: () => void = () => undefined): Promise<void> => {
    for (const end = now + seconds * 1000; now < end; now += 10) {
      if (!lead.paused && !lead.ended) lead.currentTime += lead.playbackRate / 100;
      if (lead.currentTime >= length) lead.ended = true;
      if (film.playing) film.time += 0.01;
      if (job && now >= job.until) {
        const done = ahead.finish(job.id, now);
        if (done) maps.push(done);
        job = null;
      }
      ahead.update(film.time, film.playing, now);
      await Promise.resolve().then(() => undefined);
      onStep();
    }
  };
  return { ahead, lead, maps, film, run, cutsAt, depth, lost };
}
const gaps = (maps: { time: number }[]): number[] => maps.slice(1).map(({ time }, i) => time - maps[i].time);

it('gets the wanted seconds ready faster than they last, evenly spaced, and then rests', async () => {
  const { ahead, lead, maps, run } = setUp(300, 97);
  await run(16);
  expect(ahead.isReady(0)).toBe(true);
  expect(Math.max(...gaps(maps))).toBeLessThan(0.3);
  await run(10);
  expect(lead.paused).toBe(true);
  expect(ahead.margin(0)).toBeLessThan(22);
});

it('starts early only when the AI is well ahead of the pace of the film, and still builds up the rest', async () => {
  const quick = setUp(300, 97);
  await quick.run(9);
  expect(quick.ahead.margin(0)).toBeLessThan(18);
  expect(quick.ahead.isReady(0)).toBe(true);
  quick.film.playing = true;
  await quick.run(100);
  expect(quick.ahead.margin(quick.film.time)).toBeGreaterThan(17);

  const slow = setUp(300, 330);
  await slow.run(24);
  expect(slow.ahead.margin(0)).toBeGreaterThan(10);
  expect(slow.ahead.isReady(0)).toBe(false);
});

it('keeps its distance while the film plays', async () => {
  const { ahead, film, run } = setUp(300, 97);
  await run(16);
  film.playing = true;
  let lowest = Infinity;
  await run(60, () => (lowest = Math.min(lowest, ahead.margin(film.time))));
  expect(lowest).toBeGreaterThan(17);
});

it('spaces the maps out instead of running dry when the AI is too slow', async () => {
  const { ahead, maps, film, run } = setUp(300, 330);
  await run(60);
  film.playing = true;
  let lowest = Infinity;
  await run(60, () => (lowest = Math.min(lowest, ahead.margin(film.time))));
  expect(lowest).toBeGreaterThan(15);
  expect(Math.max(...gaps(maps))).toBeLessThan(0.6);
});

it('is done at the end of a short film, and going back costs nothing', async () => {
  const { ahead, run } = setUp(8, 97);
  await run(12);
  expect(ahead.margin(3)).toBe(Infinity);
  expect(ahead.jump(0)).toBe(false);
});

it('starts again from a point with no depth and forgets the map on its way', async () => {
  const { ahead, lead, film, run } = setUp(300, 97);
  await run(3);
  film.time = 100;
  expect(ahead.jump(100)).toBe(true);
  expect(lead.currentTime).toBe(100);
  expect(ahead.margin(100)).toBe(0);
  expect(ahead.finish(1, 0)).toBeUndefined();
  await run(14);
  expect(ahead.isReady(100)).toBe(true);
});

it('goes back when frames went by unseen', async () => {
  const { lead, maps, run } = setUp(300, 97);
  await run(2);
  lead.currentTime += 8;
  await run(4);
  expect(Math.max(...gaps(maps))).toBeLessThan(0.3);
});

it('gives every shot a map of its own at once, even the shortest ones', async () => {
  const { maps, run, cutsAt, depth } = setUp(300, 60, { ...still, seconds: 20, enoughSeconds: 20, startSeconds: 10, mapsPerSecond: 2, isGentle: false });
  cutsAt.push(1.04, 1.24, 1.48, 3);
  await run(5);
  const shots = maps.filter(({ shot }) => shot);
  expect(shots).toHaveLength(4);
  shots.forEach(({ time }, i) => expect(time - cutsAt[i]).toBeLessThan(0.1));
  expect(shots.every(({ time, shot }) => shot!.from === time && shot!.after < time)).toBe(true);
  expect(vi.mocked(depth.send).mock.calls.filter(([, , startsShot]) => startsShot)).toHaveLength(4);
});

it('works out fewer maps without losing the ones there are', async () => {
  const { ahead, maps, run } = setUp(300, 97);
  await run(4);
  const before = maps.length;
  ahead.setRate(1);
  await run(8);
  expect(gaps(maps.slice(before + 1)).every((gap) => gap > 0.9 && gap < 1.2)).toBe(true);
  expect(Math.max(...gaps(maps))).toBeLessThan(1.2);
});

it('keeps the values of another AI apart from those of the one before', async () => {
  const { ahead, maps, depth, run } = setUp(300, 97);
  await run(4);
  const last = maps.at(-1)!.time;
  const count = maps.length;
  ahead.change(depth, 5);
  await run(2);
  expect(maps[count].shot).toEqual({ after: last, from: maps[count].time });
  expect(maps.slice(count + 1).every(({ shot }) => shot === null)).toBe(true);
});


it('has a whole film ready before it starts, and tells how long it takes', async () => {
  const { ahead, maps, film, run, depth } = setUp(60, 200, still);
  await run(8);
  const { share, secondsLeft } = ahead.preparation(0, 60)!;
  expect(share).toBeGreaterThan(0.2);
  expect(share).toBeLessThan(0.7);
  let seconds = 0;
  while (!ahead.isReady(0) && seconds < 60) {
    await run(1);
    seconds++;
  }
  expect(Math.abs(seconds - secondsLeft!)).toBeLessThan(5);
  expect(ahead.margin(0)).toBe(Infinity);
  expect(Math.max(...gaps(maps))).toBeLessThan(1.3);
  const { length } = vi.mocked(depth.send).mock.calls;
  film.playing = true;
  await run(50);
  expect(vi.mocked(depth.send).mock.calls).toHaveLength(length);
});

it('starts at once for who is in a hurry, and gets a good stretch ready when that is over', async () => {
  const { ahead, film, run } = setUp(900, 200, still);
  await run(6);
  expect(ahead.isReady(0)).toBe(false);
  ahead.hurry();
  expect(ahead.isReady(0)).toBe(true);
  film.playing = true;
  const margin = ahead.margin(0);
  await run(3);
  expect(ahead.margin(film.time)).toBeGreaterThan(margin);
  film.playing = false;
  ahead.wait(film.time);
  await run(15);
  expect(ahead.isReady(film.time)).toBe(false);
  await run(40);
  expect(ahead.isReady(film.time)).toBe(true);
  expect(ahead.margin(film.time)).toBeGreaterThan(110);
});

it('gets as much ready for a film that goes on from another day as for one from the beginning', async () => {
  const { ahead, film, run } = setUp(3000, 200, still);
  film.time = 1500;
  ahead.jump(1500);
  await run(20);
  expect(ahead.isReady(1500)).toBe(false);
  await run(20);
  expect(ahead.isReady(1500)).toBe(true);
  await run(60);
  expect(ahead.margin(1500)).toBeGreaterThan(300);
});

it('stops when another map would push out one that is still to be seen', async () => {
  const { ahead, maps, film, run } = setUp(900, 200, still, 60);
  await run(40);
  expect(maps.length).toBeLessThanOrEqual(60);
  expect(ahead.isReady(0)).toBe(true);
  const { length } = maps;
  film.time = 30;
  await run(5);
  expect(maps.length).toBeGreaterThan(length);
});

it('goes on while a headset plays the film, evenly spaced, at the speed the AI can give', async () => {
  for (const [aiMs, least, most] of [[500, 1.3, 1.7], [1200, 0.5, 0.9]]) {
    const keep = vi.fn();
    const { ahead, maps, film, run } = setUp(3000, aiMs, { ...still, playSpeed: { read: () => 0.8, keep } });
    await run(6);
    ahead.hurry();
    film.playing = true;
    const from = maps.length;
    const { time } = maps.at(-1)!;
    await run(60);
    const speed = (maps.at(-1)!.time - time) / 60;
    expect(speed).toBeGreaterThan(least);
    expect(speed).toBeLessThan(most);
    expect(Math.max(...gaps(maps).slice(from + 2))).toBeLessThan(1.5);
    expect(keep.mock.lastCall![0]).toBeCloseTo(speed, 0);
  }
});

it('goes on from the depth kept on another day, and starts a shot there', async () => {
  const { ahead, maps, depth, run } = setUp(300, 100, still);
  maps.push({ time: 0 }, { time: 1 }, { time: 200 });
  ahead.resume(200);
  expect(ahead.margin(0)).toBe(200);
  expect(ahead.isReady(0)).toBe(true);
  expect(depth.send).not.toHaveBeenCalled();
  await run(5);
  expect(maps[3].time).toBeCloseTo(201, 0);
  expect(maps[3].shot).toEqual({ after: 200, from: maps[3].time });
});

it('has nothing to do for a film that was kept whole', async () => {
  const { ahead, maps, depth, run } = setUp(60, 100, still);
  maps.push({ time: 0 }, { time: 59.9 });
  ahead.resume(59.9);
  await run(5);
  expect(ahead.margin(0)).toBe(Infinity);
  expect(depth.send).not.toHaveBeenCalled();
});

it('goes on when a picture is gone before it can be read', async () => {
  const { ahead, maps, run, lost } = setUp(300, 97);
  lost.every = 3;
  await run(20);
  expect(ahead.isReady(0)).toBe(true);
  expect(Math.max(...gaps(maps))).toBeLessThan(0.6);
});
