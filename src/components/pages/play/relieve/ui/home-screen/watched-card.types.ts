export interface WatchedCard {
  id: string;
  title: string;
  /** Address of its picture, or empty. */
  picture: string;
  /** 0 to 1. */
  share: number;
  detail: string;
}
