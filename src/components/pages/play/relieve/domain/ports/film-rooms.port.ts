import type { Parcel, Talk } from '../together/together.types';

/** Direct connection with another person of the room. */
export interface PartyLine {
  onTalk: (talk: Talk) => void;
  onParcel: (parcel: Parcel) => void;
  /** Called once, also when this side closes it. */
  onClose: () => void;
  say(talk: Talk): void;
  sendParcel(parcel: Parcel): void;
  /** Waits until what was sent has nearly left. */
  drained(): Promise<void>;
  close(): void;
}

export interface RoomDoor {
  /** Nobody else can come in. Who is inside stays. */
  close(): void;
}

export interface RoomDoorEvents {
  /** The code others need. It changes if the server forgets the room. */
  onCode(code: string): void;
  onArrival(line: PartyLine): void;
  /** Whether somebody else fits, with `coming` on their way in. */
  hasRoom(coming: number): boolean;
}

/** Rooms to watch a film with others. Rejects with words for the viewer. */
export interface FilmRooms {
  open(events: RoomDoorEvents): Promise<RoomDoor>;
  join(code: string): Promise<PartyLine>;
}
