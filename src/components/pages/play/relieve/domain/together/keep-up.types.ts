/** How to get to where the host is. */
export interface KeepUp {
  /** Second to jump to, or null to stay on the way. */
  jumpTo: number | null;
  rate: number;
}
