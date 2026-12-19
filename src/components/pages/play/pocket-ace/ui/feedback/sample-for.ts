import type { PocketAceEvent } from '../../domain/pocket-ace.types';
import type { PocketAceSample } from '../../domain/ports/pocket-ace-audio.port';

/** Sample of an event, or null when it makes no sound. */
export function sampleFor({ type, kind }: PocketAceEvent): PocketAceSample | null {
  switch (type) {
    case 'volley':
      return kind === 'mine' ? 'mine' : null;
    case 'victory':
      return null;
    default:
      return type;
  }
}
