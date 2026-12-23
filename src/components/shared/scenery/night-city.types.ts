import type { ReflectedRoom } from '../aframe/reflections.types';
import type { SearchLight } from './search-lights.types';

/** What changes from one rooftop to another. */
export interface NightCityPlan {
  /** Model of the roof, with its wet floor at the height 0. */
  stage: string;
  room: ReflectedRoom;
  lights: readonly SearchLight[];
  sky: { low: string; high: string; haze: string };
}
