// Shared pieces for every act. Add nothing act-specific here.
import { Flt, Host, List, raise, typeName, type Val, type VM } from '../lang/vm.ts';
import type { Night, Run } from './run.ts';
export const VILLAGES = 'Marrowfen,Owlstead,Tarn Hollow,Pitwick,Emberlow,Saltmere,Ninefold,Hagstone,Brack,Willowend,Cinderby,Fallow Cross,Lantern Rise,Gullet,Mossgate,Thistledown,Oxbow,Crowmarsh,Drumlin,Quill,Hartsbane,Underhill,Fennimore,Rookery,Stillwater,Barrow End,Copperfell,Larkspur,Mudwall,Nettlebed,Ravenscar,Sedge,Tallow,Umber,Vexley,Windle,Yarrow,Ashgrove,Birchlight,Dunmoor'.split(',');
const A = 'Al,Bar,Cor,Dun,El,Fen,Gar,Hol,Is,Jor,Kel,Lor,Mar,Nor,Or,Pen,Quin,Ros,Sel,Tor,Ul,Ves,Wyn,Yor,Zel,Bri,Cal,Dra,Eth,Fal,Gren,Har,Ing,Jas,Kor,Lin,Mor,Nim,Osk,Pry,Rav,Sar,Tam,Und,Vor,Wil,Yes,Ab,Bel,Cass,Dov,Em,Fos,Gil,Hes,Iv,Jun,Kit,Lam,Mil'.split(','), B = 'ack,bury,combe,dale,ern,ford,grave,holt,ick,jay,kin,low,mond,ness,ock,pike,quay,ridge,stone,thorn,ult,vane,wick,yard,zell,bridge,croft,den,ell,fast,gate,ham,ings,land,mere,nock,over,path,rook,sett,tide,under,vale,wood,yell,ash,brook,cliff,down,edge'.split(',');
export const NAMES = A.flatMap(a => B.map(b => a + b));
export const shuffle = (a: any[], rnd: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
export const gap = (r: Run, mean: number) => Math.floor(r.rnd() * mean * 2);
export const roadArg = (r: Run, x: Val, n: number) => { if (typeof x !== 'number') raise('TypeError', `a road is a whole number, not ${typeName(x)}`); if (x < 0 || x >= n) raise('ValueError', `there is no road ${x}. Roads go from 0 to ${n - 1}`); return x };
export const books = (r: Run, fetchCost: number, sendCost = 10): Record<string, (vm: VM, a: Val[]) => Val> => ({
  fetch: (_vm, [n]) => { const w = r.world; if (typeof n !== 'string') raise('TypeError', 'fetch() needs a name, such as letter.to'); if (!w.all.has(n)) raise('ValueError', `there is no address book for ${n}`); if (w.desk.has(n)) raise('ValueError', `the book for ${n} is already on the desk`); if (w.desk.size >= w.cap) raise('RuntimeError', `the desk is full (${w.cap} books). Put one back first`); r.spend(fetchCost); w.desk.add(n); w.fetched++; r.emit('fetch', { n: w.desk.size }); return null },
  put_back: (_vm, [n]) => { r.spend(5); if (!r.world.desk.delete(n)) raise('ValueError', `the book for ${n} is not on the desk`); r.emit('back', { n: r.world.desk.size }); return null },
  send: (_vm, [h]) => { const l = r.held(h), n = l.h.at.to; if (!r.world.desk.has(n)) raise('RuntimeError', `you need the book for ${n} on the desk before you can send this`); r.spend(sendCost); r.deliver(l, l.road); return null },
});
// Popular names drift through the night: a hot group that slowly changes, plus a few strangers.
export const drifting = (r: Run, n: number, names: string[], hot: number, turn: number) => { const h = names.slice(0, hot); let nx = hot; const out: string[] = []; for (let i = 0; i < n; i++) { if (r.rnd() < turn) h[Math.floor(r.rnd() * hot)] = names[nx++ % names.length]; const u = r.rnd(); out.push(h[Math.floor(u * u * hot)]) } return out };

export const W: Night['calls'] = [['is_open()', 'free', 'True while letters are still coming or waiting'], ['waiting()', '1 tick', 'How many letters are in the tray'], ['wait()', '1 tick', 'Sleep until the tray has a letter'], ['take()', '2 ticks', 'Pick up the oldest letter']];


/** Turns a plain JS value into a Python one: arrays become lists, 0.5 becomes a float, undefined becomes None. */
export const py = (x: any): Val => Array.isArray(x) ? new List(x.map(py)) : x === undefined ? null : typeof x === 'number' && !Number.isInteger(x) ? new Flt(x) : x;
/** Reads a number the player passed in, int or float. */
export const num = (x: Val, what: string): number => { const v = x instanceof Flt ? x.f : x; if (typeof v !== 'number' || v !== v) raise('TypeError', `${what} must be a number, not ${typeName(x)}`); return v };
export const int = (x: Val, what: string, lo = -Infinity, hi = Infinity): number => { if (typeof x !== 'number') raise('TypeError', `${what} must be a whole number, not ${typeName(x)}`); if (x < lo || x > hi) raise('ValueError', `${what} must be between ${lo} and ${hi}, not ${x}`); return x };
/** A letter that asks a question. `want` is the hidden right answer, compared the way Python compares with ==. */
export const question = (r: Run, at: number, due: number, road: number, attrs: Record<string, Val>, want: any) => { const l = r.letter(at, due, road, Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, py(v)]))); (r.world.want ??= new Map()).set(l, py(want)); return l };
/** `answer(letter, value)`: a wrong answer loses the letter, a right one after letter.due is late. */
export const answer = (r: Run, cost = 10) => (vm: VM, [h, x]: Val[]): Val => { const l = r.held(h, 'answer'); r.spend(cost); if (vm.eq(x === undefined ? null : x, r.world.want.get(l))) r.deliver(l, l.road); else { l.state = 'gone'; r.lost++; r.blame(`the answer ${vm.repr(x === undefined ? null : x).slice(0, 40)} for letter ${l.h.at.id} was wrong`); r.emit('lost', { road: l.road }) } return null };
export { Host };
