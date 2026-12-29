import { joinBytes } from './join-bytes';
import { unpackParcel } from './parcels';
import type { Parcel } from './together.types';

/** Puts together the pieces of each parcel, which arrive in order. */
export class ParcelJoiner {
  private pieces: Uint8Array<ArrayBuffer>[] = [];

  /** The parcel, if this was its last piece. */
  add(piece: Uint8Array<ArrayBuffer>): Parcel | null {
    this.pieces.push(piece.subarray(1));
    if (piece[0] === 0) return null;
    const parcel = unpackParcel(joinBytes(this.pieces));
    this.pieces = [];
    return parcel;
  }
}
