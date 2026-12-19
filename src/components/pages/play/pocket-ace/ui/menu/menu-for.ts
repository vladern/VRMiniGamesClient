import type { Menu, MenuContext, MenuOption } from './menu.types';

/** The menu for this moment, or null while the player flies. */
export function menuFor({ state, isPaused, isMusicOn, isSoundOn, isInVr }: MenuContext): Menu | null {
  const audio: MenuOption[] = [
    { action: 'music', label: `Music: ${isMusicOn ? 'on' : 'off'}` },
    { action: 'sound', label: `Sounds: ${isSoundOn ? 'on' : 'off'}` },
  ];
  const { status, mode, sector, score, wave } = state;
  const isArcade = mode === 'arcade';
  switch (status) {
    case 'menu':
      return {
        title: 'POCKET ACE',
        note: 'You can play standing or seated.',
        options: [{ action: 'campaign', label: 'Campaign' }, { action: 'arcade', label: 'Arcade: one hit' }, ...audio],
      };
    case 'gameover':
      return {
        title: 'GAME OVER',
        note: isArcade ? `Score ${score}, wave ${wave + 1}` : `Score ${score}, sector ${sector + 1}`,
        options: [
          isArcade ? { action: 'arcade', label: 'Play again' } : { action: 'retry', label: `Retry sector ${sector + 1}` },
          { action: 'menu', label: 'Main menu' },
        ],
      };
    case 'victory':
      return {
        title: 'CAMPAIGN CLEAR',
        note: `Score ${score}`,
        options: [
          { action: 'campaign', label: 'Play again' },
          { action: 'arcade', label: 'Arcade: one hit' },
          { action: 'menu', label: 'Main menu' },
        ],
      };
    case 'playing':
      if (!isPaused) return null;
      return {
        title: 'PAUSED',
        note: `Score ${score}`,
        options: [
          { action: 'resume', label: 'Resume' },
          ...audio,
          { action: 'menu', label: 'Main menu' },
          ...(isInVr ? [{ action: 'leave-vr', label: 'Leave VR' } as const] : []),
        ],
      };
  }
}
