/** The networks that most routers make, by how common they are. A page isn't told which one it is on. */
const USUAL = ['192.168.1', '192.168.0', '10.0.0', '192.168.100', '192.168.178', '192.168.50', '192.168.68', '192.168.8'];
const HOSTS = 254;
export const JELLYFIN_PORT = 8096;

/** The addresses that only exist at home: browsers let a safe page talk to them over http. */
export function isHomeHost(host: string): boolean {
  return /^(10\.\d+|192\.168|172\.(1[6-9]|2\d|3[01]))\.\d+\.\d+$/.test(host) || host.endsWith('.local');
}

/** Where a Jellyfin may be, one network at a time. The networks of the `hints`, such as the host of this page, go first. */
export function homeNetworks(hints: string[]): string[][] {
  const known = hints.filter((host) => isHomeHost(host) && !host.endsWith('.local')).map((host) => host.slice(0, host.lastIndexOf('.')));
  return [...new Set([...known, ...USUAL])].map((network) => Array.from({ length: HOSTS }, (_, index) => `http://${network}.${index + 1}:${JELLYFIN_PORT}`));
}
