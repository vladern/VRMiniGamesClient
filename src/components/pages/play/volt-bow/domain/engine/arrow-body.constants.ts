/*
 * The arrow is a rigid body with nearly all its weight in the tip, like the one of Longbow. The numbers come from the prefab
 * that Valve published with the SteamVR plugin (Arrow.prefab, BSD-3): a tip of 1 kg without drag joined to a shaft of 0.1 kg
 * and 0.82 m with drag 1. The air holds back only the shaft, so the tail always ends up behind the tip.
 */
const TIP_KG = 1;
const SHAFT_KG = 0.1;
const SHAFT_M = 0.82;
const SHAFT_DRAG = 1;
const SPIN_DRAG = 0.05;
/** From the middle of the shaft and from the tip to the balance point. */
const SHAFT_ARM_M = 0.357;
const TIP_ARM_M = 0.036;
const INERTIA = SHAFT_KG * (SHAFT_M ** 2 / 12 + SHAFT_ARM_M ** 2) + TIP_KG * TIP_ARM_M ** 2;

/** From the nock to the tip. */
export const ARROW_LENGTH_M = 0.8;
/** Share of its speed that the arrow loses each second. */
export const AIR_DRAG = (SHAFT_KG * SHAFT_DRAG) / (TIP_KG + SHAFT_KG);
/** How hard the air turns the arrow towards where it flies, for each m/s and each radian. */
export const AIR_TURN = (SHAFT_KG * SHAFT_DRAG * SHAFT_ARM_M) / INERTIA;
/** Share of its turning that it loses each second. */
export const TURN_DRAG = (SHAFT_KG * SHAFT_DRAG * SHAFT_ARM_M ** 2) / INERTIA + SPIN_DRAG;
/** Radians per second around its own axis: the most that Unity lets a body spin. */
export const ARROW_SPIN = 7;
/** What is left of the speed when it bounces. */
export const BOUNCE = 0.25;
