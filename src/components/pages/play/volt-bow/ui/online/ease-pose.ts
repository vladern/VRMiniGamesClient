import { along, unit } from '../../domain/engine/vec';
import type { ArcherPose } from '../../domain/coop/coop.types';

/** Goes a share of the way to the last pose, so that twenty packets a second look like a person. */
export function easePose(from: ArcherPose, to: ArcherPose, share: number): ArcherPose {
  const eye = along(from.eye, to.eye, share);
  const ahead = unit(along(from.ahead, to.ahead, share));
  const a = from.bow;
  const b = to.bow;
  if (!a || !b || a.isMirrored !== b.isMirrored) return { eye, ahead, bow: b };
  return {
    eye,
    ahead,
    bow: {
      ...b,
      rest: along(a.rest, b.rest, share),
      forward: unit(along(a.forward, b.forward, share)),
      up: unit(along(a.up, b.up, share)),
      // The string goes back at once.
      pull: b.pull < a.pull ? b.pull : a.pull + (b.pull - a.pull) * share,
      hand: along(a.hand, b.hand, share),
      arrow: a.arrow && b.arrow ? unit(along(a.arrow, b.arrow, share)) : b.arrow,
    },
  };
}
