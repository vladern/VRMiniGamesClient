export interface RoomMaterial {
  /** Linear colour. */
  tint: [number, number, number];
  /** Which of the drawn surfaces it uses. */
  layer: number;
  /** Times it repeats in a metre, along the grain and across. */
  repeat: [number, number];
  bump: number;
  roughness: number;
  metal: number;
}
