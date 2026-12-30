import { expect, it } from 'vitest';
import { WorkShare } from './work-share';

const REFRESH = 1000 / 72;

/** `every`: one refresh in so many is missed. */
function play(share: WorkShare, from: number, seconds: number, every = Infinity): number {
  let at = from;
  for (let i = 1; at < from + seconds * 1000; i++) share.refresh((at += i % every === 0 ? REFRESH * 2 : REFRESH));
  return at;
}

it('lets the AI do more while the picture is smooth, and less as soon as it is not', () => {
  const share = new WorkShare();
  const { rest } = share;
  const at = play(share, 1000, 5);
  const eager = share.rest;
  expect(eager).toBeLessThan(rest);
  play(share, at, 15, 8);
  expect(share.rest).toBeGreaterThan(eager * 3);
});

it('never stops the AI nor leaves it without rest', () => {
  const share = new WorkShare();
  const at = play(share, 1000, 60, 4);
  expect(share.rest).toBe(3);
  play(share, at, 90);
  expect(share.rest).toBe(0.1);
});

it('notices a picture that goes at half its rate all the time', () => {
  const share = new WorkShare();
  let at = play(share, 1000, 3);
  const { rest } = share;
  for (let i = 0; i < 200; i++) share.refresh((at += REFRESH * 2));
  expect(share.rest).toBeGreaterThan(rest);
});

it('counts the refreshes that come late although the next one makes up for them', () => {
  const share = new WorkShare();
  let at = play(share, 1000, 3);
  const { rest } = share;
  for (let i = 0; i < 400; i++) share.refresh((at += REFRESH * (i % 10 === 0 ? 1.49 : i % 10 === 1 ? 0.51 : 1)));
  expect(share.rest).toBeGreaterThan(rest);
});

it('goes on although a piece of the film arrives every three seconds and stops the picture for a moment', () => {
  const share = new WorkShare();
  let at = 1000;
  // For the film and for the one that is read ahead, each time with a few late refreshes around.
  for (let i = 1; i < 72 * 60; i++) share.refresh((at += i % 216 === 0 || i % 216 === 80 ? 75 : i % 216 < 8 || i % 216 === 85 ? REFRESH * 2 : REFRESH));
  expect(share.rest).toBe(0.1);
});
