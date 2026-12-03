export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface StickVector {
  x: number;
  y: number;
}

/**
 * Intersects a 3D controller ray with a vertical Z plane (e.g. Pong's PLAYER_Z).
 * Returns null if the ray is pointing away from or parallel to the plane.
 */
export function intersectRayWithZPlane(
  origin: Vec3,
  direction: Vec3,
  planeZ: number,
  maxDist = 30
): { x: number; y: number } | null {
  if (Math.abs(direction.z) < 1e-4) {
    return null;
  }
  const t = (planeZ - origin.z) / direction.z;
  if (t <= 0.05 || t > maxDist) {
    return null;
  }
  return {
    x: origin.x + direction.x * t,
    y: origin.y + direction.y * t,
  };
}

/**
 * Extracts normalized 2D thumbstick axes from WebXR standard gamepad axes
 * (axes[2], axes[3] primary; falls back to axes[0], axes[1]) with deadzone.
 */
export function readXrThumbstick(axes: readonly number[] | undefined, deadzone = 0.28): StickVector {
  if (!axes || axes.length === 0) {
    return { x: 0, y: 0 };
  }

  let rawX = 0;
  let rawY = 0;
  if (axes.length >= 4) {
    rawX = Math.abs(axes[2]) >= Math.abs(axes[0]) ? axes[2] : axes[0];
    rawY = Math.abs(axes[3]) >= Math.abs(axes[1]) ? axes[3] : axes[1];
  } else if (axes.length >= 2) {
    rawX = axes[0];
    rawY = axes[1];
  }

  return {
    x: Math.abs(rawX) >= deadzone ? rawX : 0,
    y: Math.abs(rawY) >= deadzone ? rawY : 0,
  };
}
