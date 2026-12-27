import type { Night } from './run.ts';
import { desk } from './acts/desk.ts';
import { floor } from './acts/floor.ts';
import { roadsA } from './acts/roadsA.ts';
import { roadsB } from './acts/roadsB.ts';
import { ledgerA } from './acts/ledgerA.ts';
import { ledgerB } from './acts/ledgerB.ts';
import { regionA } from './acts/regionA.ts';
import { regionB } from './acts/regionB.ts';
import { winterA } from './acts/winterA.ts';
import { winterB } from './acts/winterB.ts';
import { furnaceA } from './acts/furnaceA.ts';
import { furnaceB } from './acts/furnaceB.ts';
import { lldA } from './acts/lldA.ts';
import { lldB } from './acts/lldB.ts';
import { hldA } from './acts/hldA.ts';
import { hldB } from './acts/hldB.ts';
import { dsaA } from './acts/dsaA.ts';
import { dsaB } from './acts/dsaB.ts';
import { dsaC } from './acts/dsaC.ts';
import { storeA } from './acts/storeA.ts';
import { storeB } from './acts/storeB.ts';
import { wireA } from './acts/wireA.ts';
import { wireB } from './acts/wireB.ts';
import { pyA } from './acts/pyA.ts';
import { mlA } from './acts/mlA.ts';
import { mlB } from './acts/mlB.ts';
import { agentsA } from './acts/agentsA.ts';
import { agentsB } from './acts/agentsB.ts';
import { voltA } from './acts/voltA.ts';
import { voltB } from './acts/voltB.ts';
import { logicA } from './acts/logicA.ts';
import { logicB } from './acts/logicB.ts';
import { metalA } from './acts/metalA.ts';
import { metalB } from './acts/metalB.ts';
import { robotA } from './acts/robotA.ts';
import { robotB } from './acts/robotB.ts';
import { sigA } from './acts/sigA.ts';
import { sigB } from './acts/sigB.ts';
import { cloudA } from './acts/cloudA.ts';
import { cloudB } from './acts/cloudB.ts';
import { webA } from './acts/webA.ts';
import { webB } from './acts/webB.ts';
import { distA } from './acts/distA.ts';
import { distB } from './acts/distB.ts';
import { dsxA } from './acts/dsxA.ts';
import { dsxB } from './acts/dsxB.ts';
import { deepA } from './acts/deepA.ts';
import { deepB } from './acts/deepB.ts';
import { llmA } from './acts/llmA.ts';
import { llmB } from './acts/llmB.ts';
import { langA } from './acts/langA.ts';
import { langB } from './acts/langB.ts';
import { pixelA } from './acts/pixelA.ts';
import { pixelB } from './acts/pixelB.ts';
import { bookA } from './acts/bookA.ts';
import { bookB } from './acts/bookB.ts';
import { quantA } from './acts/quantA.ts';
import { quantB } from './acts/quantB.ts';
import { fastA } from './acts/fastA.ts';
import { fastB } from './acts/fastB.ts';

export const ACTS: { key: string; title: string; line: string; nights: Night[] }[] = [
  { key: 'desk', title: 'The desk', line: 'A post office that has been dark for eleven years', nights: desk },
  { key: 'floor', title: 'The sorting floor', line: 'Behind a bricked-up door, a hall full of moving belts', nights: floor },
  { key: 'roads', title: 'The roads', line: 'Out past the last lamp, where the map stops being true', nights: [...roadsA, ...roadsB] },
  { key: 'ledger', title: 'The ledger', line: 'Eleven years of accounts, and some of them are dated tomorrow', nights: [...ledgerA, ...ledgerB] },
  { key: 'region', title: 'The region', line: 'Every valley wants to be on the network', nights: [...regionA, ...regionB] },
  { key: 'winter', title: 'The long winter', line: 'Machines, storms, and someone changing things at night', nights: [...winterA, ...winterB] },
  { key: 'furnace', title: 'Under the floor', line: 'Something down there has been learning to read', nights: [...furnaceA, ...furnaceB] },
  { key: 'lld', title: 'The toolmaker’s shop', line: 'Every customer changes their mind', nights: [...lldA, ...lldB] },
  { key: 'hld', title: 'The planning room', line: 'A paper country, and every line on it has to carry weight', nights: [...hldA, ...hldB] },
  { key: 'dsa', title: 'The long climb', line: 'Older puzzles, cut into the rock beside the path', nights: [...dsaA, ...dsaB, ...dsaC] },
  { key: 'store', title: 'The stone library', line: 'Where things are kept so that fire cannot take them', nights: [...storeA, ...storeB] },
  { key: 'wire', title: 'The wire', line: 'Fog, locks, strangers, and one line between two hills', nights: [...wireA, ...wireB] },
  { key: 'py', title: 'The clockmaker', line: 'You use these tools every day. Look inside one', nights: [...pyA] },
  { key: 'ml', title: 'The weather house', line: 'Forty years of rain, and a guess about tomorrow', nights: [...mlA, ...mlB] },
  { key: 'agents', title: 'The couriers', line: 'They can think a little. That is the trouble', nights: [...agentsA, ...agentsB] },
  { key: 'volt', title: 'The lamp works', line: 'A little current goes a long way, and too much goes further', nights: [...voltA, ...voltB] },
  { key: 'logic', title: 'The silent machine', line: 'It answers yes or no, and that turns out to be enough', nights: [...logicA, ...logicB] },
  { key: 'metal', title: 'The engine room', line: 'Small machines that must never be late', nights: [...metalA, ...metalB] },
  { key: 'robot', title: 'The walking yard', line: 'Everything here moves, and most of it knows where it is', nights: [...robotA, ...robotB] },
  { key: 'sig', title: 'The listening post', line: 'A light far out on the water, blinking for somebody', nights: [...sigA, ...sigB] },
  { key: 'cloud', title: 'The weather balloons', line: 'Somebody else’s machines, and your bill', nights: [...cloudA, ...cloudB] },
  { key: 'web', title: 'The front counter', line: 'Everybody comes to the counter, and some of them lie', nights: [...webA, ...webB] },
  { key: 'dist', title: 'The seven bells', line: 'They ring only when most of them agree', nights: [...distA, ...distB] },
  { key: 'dsx', title: 'The deep stair', line: 'Numbered steps, going down', nights: [...dsxA, ...dsxB] },
  { key: 'deep', title: 'The mirror room', line: 'It shows you what you want to see. Careful', nights: [...deepA, ...deepB] },
  { key: 'llm', title: 'The word mill', line: 'Words go in whole and come out in pieces', nights: [...llmA, ...llmB] },
  { key: 'lang', title: 'The translators', line: 'They mean exactly what you wrote', nights: [...langA, ...langB] },
  { key: 'pixel', title: 'The picture house', line: 'Sixty chances every second to get it right', nights: [...pixelA, ...pixelB] },
  { key: 'book', title: 'The exchange', line: 'Two prices for everything, and no time to think', nights: [...bookA, ...bookB] },
  { key: 'quant', title: 'The dice house', line: 'She will always offer you a bet', nights: [...quantA, ...quantB] },
  { key: 'fast', title: 'The short wire', line: 'The distance is short, and it is still too far', nights: [...fastA, ...fastB] },
];
export const NIGHTS = ACTS.flatMap(a => a.nights);
export const byId = (id: string) => NIGHTS.find(n => n.id === id);
