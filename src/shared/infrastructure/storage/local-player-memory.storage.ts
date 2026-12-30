import type { PlayerMemory } from '../../domain/ports/player-memory.port';
import { browserStorage } from './browser-storage';

const NAME_KEY = 'vrmg_guest_name_v1';
const LEARNT_KEY = 'vrmg_vr_tutorial_v1';

export class LocalPlayerMemory implements PlayerMemory {
  name(): string | null {
    return browserStorage.get(NAME_KEY)?.trim() || null;
  }

  keepName(name: string): void {
    browserStorage.set(NAME_KEY, name);
  }

  hasLearnt(): boolean {
    return browserStorage.get(LEARNT_KEY) === 'done';
  }

  keepLearnt(): void {
    browserStorage.set(LEARNT_KEY, 'done');
  }
}
