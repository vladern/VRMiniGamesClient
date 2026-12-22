export type ScreenKind = 'desktop' | 'tablet' | 'phone';

export interface Placement {
  position: string;
  rotation: string;
  scale: string;
}

/** Where the camera and the pieces around the board go on each screen. */
export interface SceneLayout {
  rig: string;
  fov: number;
  sidePanels: boolean;
  next: Placement;
  rival: Placement;
}
