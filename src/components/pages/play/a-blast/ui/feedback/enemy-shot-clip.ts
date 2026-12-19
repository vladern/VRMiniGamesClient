import { isBossType } from '../../domain/ablast-bosses';
import type { AblastEnemyType } from '../../domain/ablast.types';

export function enemyShotClip(type?: AblastEnemyType): string {
  if (type && isBossType(type)) return 'enemy3shoot';
  if (type === 'heavy') return 'enemy2shoot';
  return type === 'striker' ? 'enemy1shoot' : 'enemy0shoot';
}
