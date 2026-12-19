import type { Three } from './three.types';

/** three.js as loaded by A-Frame, or undefined before it is there. */
export function getThree(): Three | undefined {
  return (globalThis as { THREE?: Three }).THREE;
}
