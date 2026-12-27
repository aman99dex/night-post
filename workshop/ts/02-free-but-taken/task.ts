import type { Slip } from './slips.ts';

export type Berth = {
  state: string;
  ship?: string;
  since?: number;
  reason?: string;
};

/** One line on the board: "free", "Tern since 6" or "closed: the crane fell in". */
export function board(berth: Berth): string {
  if (berth.ship) return `${berth.ship} since ${berth.since}`;
  if (berth.reason) return `closed: ${berth.reason}`;
  return 'free';
}

/** One line in the book: "Tern came to berth 0", "Tern left" or "Tern pays 40 pence". */
export function entry(slip: Slip): string {
  switch (slip.kind) {
    case 'arrived': return `${slip.ship} came to berth ${slip.berth}`;
    case 'left': return `${slip.ship} left`;
    default: return '';
  }
}
