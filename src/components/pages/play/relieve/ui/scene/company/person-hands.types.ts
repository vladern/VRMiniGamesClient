import type { RawShaderMaterial, SkinnedMesh } from 'three';
import type { FingerSprings } from '../../../domain/company/finger-springs';
import type { HandRig } from './hand-rig';

export interface ShownHand {
  mesh: SkinnedMesh;
  material: RawShaderMaterial;
  rig: HandRig;
  springs: FingerSprings;
}
