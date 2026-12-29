export const MODES = [
  { id: 'red-cyan', name: 'Red and cyan glasses', note: 'Keeps colours best', left: '#ff3b3b', right: '#19d3da' },
  { id: 'red-green', name: 'Red and green glasses', note: 'For older glasses', left: '#ff3b3b', right: '#2fc25b' },
  { id: 'side-by-side', name: 'Side by side', note: 'Phone viewer or 3D TV', left: '#98a0b8', right: '#98a0b8' },
  { id: 'flat', name: 'No 3D', note: 'The original picture', left: '#4a5170', right: '#4a5170' },
] as const;

export const LAYOUTS = [
  { id: 'mono', name: 'A normal video or photo' },
  { id: 'side-by-side', name: 'Already 3D, one view beside the other' },
  { id: 'over-under', name: 'Already 3D, one view over the other' },
] as const;

export const QUALITIES = [
  { id: 'auto', name: 'Automatic' },
  { id: 'best', name: 'Best' },
  { id: 'balanced', name: 'Balanced' },
  { id: 'light', name: 'Light, for a cooler device' },
] as const;
