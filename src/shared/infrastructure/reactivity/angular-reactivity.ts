import { computed, signal } from '@angular/core';
import type { Reactivity } from '../../domain/reactivity';

export const angularReactivity: Reactivity = {
  cell: (initial) => signal(initial),
  derived: (compute) => computed(compute),
};
