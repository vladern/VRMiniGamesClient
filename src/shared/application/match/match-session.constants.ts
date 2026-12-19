/** Well inside the server's 10-minute limit for waiting rooms. */
export const ROOM_KEEP_ALIVE_MS = 60_000;
/** One miss can be a server restart or another instance answering, so wait before calling a room gone. */
export const ROOM_GONE_AFTER_MS = 10_000;
