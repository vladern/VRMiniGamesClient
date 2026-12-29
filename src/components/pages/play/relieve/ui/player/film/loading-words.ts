/** What to say while the AI arrives. After the download it still has to get ready, without telling how far it is. */
export function loadingWords(loaded: number, total: number): string {
  if (total > 0 && loaded >= total) return 'Almost ready…';
  return total > 0 ? `Getting the 3D ready for the first time: ${Math.round((loaded / total) * 100)}%` : 'Getting the 3D ready for the first time…';
}
