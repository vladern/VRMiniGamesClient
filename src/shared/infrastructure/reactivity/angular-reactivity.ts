import { computed, signal } from '@angular/core';
import type { Reactivity } from '../../domain/ports/reactivity.port';

export const angularReactivity: Reactivity = {
  cell: (initial) => signal(initial),
  derived: (compute) => computed(compute),
};
