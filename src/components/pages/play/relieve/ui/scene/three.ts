import { getThree } from '../../../../../shared/aframe/three-global';

/** The three.js that A-Frame already loaded, with its types, so the page doesn't download a second one. */
export const THREE = getThree() as typeof import('three');
