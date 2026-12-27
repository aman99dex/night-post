import { same } from './kit.ts';
import { board, entry } from './task.ts';

same(board({ state: 'free' }), 'free', "board({ state: 'free' })");
same(board({ state: 'taken', ship: 'Tern', since: 6 }), 'Tern since 6', "board({ state: 'taken', ship: 'Tern', since: 6 })");
same(board({ state: 'closed', reason: 'the crane fell in' }), 'closed: the crane fell in', "board({ state: 'closed', reason: 'the crane fell in' })");

same(entry({ kind: 'arrived', ship: 'Tern', berth: 0 }), 'Tern came to berth 0', "entry({ kind: 'arrived', ship: 'Tern', berth: 0 })");
same(entry({ kind: 'left', ship: 'Tern' }), 'Tern left', "entry({ kind: 'left', ship: 'Tern' })");
same(entry({ kind: 'fined', ship: 'Tern', pence: 40 }), 'Tern pays 40 pence', "entry({ kind: 'fined', ship: 'Tern', pence: 40 })",
  '  This kind was forgotten, and nobody noticed. What does your code do with a kind that it does not know?');
