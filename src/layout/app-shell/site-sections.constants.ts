/** Main sections of the site, in menu order. */
export const SITE_SECTIONS = [
  { place: 'games', path: '/games', label: 'Games', shortLabel: 'Games', icon: 'gamepad' },
  { place: 'friends', path: '/friends', label: 'Play with friends', shortLabel: 'Friends', icon: 'users' },
  { place: 'rankings', path: '/rankings', label: 'Rankings', shortLabel: 'Rankings', icon: 'trophy' },
] as const;
