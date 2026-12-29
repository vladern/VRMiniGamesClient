/** Newer browsers have split the old name in two. */
const NAMES = ['local-network', 'local-network-access'];

/** Whether the viewer lets this page talk to the devices at home. Null in browsers that don't ask. */
export async function localNetworkPermission(): Promise<PermissionState | null> {
  for (const name of NAMES) {
    try {
      return (await navigator.permissions.query({ name: name as PermissionName })).state;
    } catch {
      // This browser doesn't know the name.
    }
  }
  return null;
}
