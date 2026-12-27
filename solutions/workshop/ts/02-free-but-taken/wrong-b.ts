import type { Slip } from './slips.ts';

export type Berth =
  | { state: 'free' }
  | { state: 'taken'; ship: string; since: number }
  | { state: 'closed'; reason: string };

/** One line on the board: "free", "Tern since 6" or "closed: the crane fell in". */
export function board(berth: Berth): string {
  switch (berth.state) {
    case 'free': return 'free';
    case 'taken': return `${berth.ship} since ${berth.since}`;
    case 'closed': return `closed: ${berth.reason}`;
  }
}

/** One line in the book: "Tern came to berth 0", "Tern left" or "Tern pays 40 pence". */
export function entry(slip: Slip): string {
  switch (slip.kind) {
    case 'arrived': return `${slip.ship} came to berth ${slip.berth}`;
    case 'left': return `${slip.ship} left`;
    case 'fined': return `${slip.ship} pays ${slip.pence} pence`;
    default: throw new Error('a strange slip');
  }
}
