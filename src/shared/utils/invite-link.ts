/** Copies an invite link to this site. Resolves to false when there is no clipboard or it is blocked. */
export async function copyInviteLink(path: string, params: Record<string, string>): Promise<boolean> {
  if (typeof window === 'undefined' || !window.navigator?.clipboard) return false;
  try {
    await window.navigator.clipboard.writeText(`${window.location.origin}${path}?${new URLSearchParams(params)}`);
    return true;
  } catch {
    return false;
  }
}
