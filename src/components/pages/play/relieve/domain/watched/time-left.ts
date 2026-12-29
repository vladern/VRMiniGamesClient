/** How much is left, as people say it: "48 min left", "1 h 12 min left". */
export function timeLeft(position: number, duration: number): string {
  const minutes = Math.max(1, Math.round((duration - position) / 60));
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min left` : `${minutes} min left`;
}
