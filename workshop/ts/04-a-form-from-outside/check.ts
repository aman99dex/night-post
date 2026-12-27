import { look, need, same, stop } from './kit.ts';
import { readManifest, type Reading } from './task.ts';

function read(text: string): Reading {
  try { return readManifest(text); }
  catch (e) { return stop(`readManifest(${look(text)}) must never throw, but it did:`, `  ${e}`); }
}
/** sealed: undefined is as good as no sealed at all. The type allows both. */
function plain(r: Reading): Reading {
  if (r.ok && r.manifest.sealed === undefined) { const { sealed, ...manifest } = r.manifest; return { ok: true, manifest }; }
  return r;
}
const paths = (r: Reading) => r.ok ? 'no problems at all' : r.problems.map(p => p.split(':')[0]).sort();
function bad(value: unknown, want: string[], why = '') {
  const text = typeof value === 'string' ? value : JSON.stringify(value), r = read(text);
  same(paths(r), want.sort(), `The places of the problems in ${text}`, ...(why ? ['  ' + why] : []));
  need(!r.ok && r.problems.every(p => /^\S+: \S/.test(p)), `Each problem is a line like "crates[1].kilos: must be a number". These are not: ${look(r)}`);
}
const good = { ship: 'Tern', crates: [{ label: 'salt', kilos: 40 }, { label: 'tea', kilos: 0.5 }], sealed: true };

same(read(JSON.stringify(good)), { ok: true, manifest: good }, `readManifest('${JSON.stringify(good)}')`);
same(plain(read('{"ship":"Tern","crates":[]}')), { ok: true, manifest: { ship: 'Tern', crates: [] } }, `readManifest('{"ship":"Tern","crates":[]}')`,
  '  sealed may be missing, and an empty list of crates is fine.');

bad('{"ship":"Tern', ['text'], 'The line broke in the middle of the message, so this is not JSON.');
bad('', ['text'], 'An empty text is not JSON either.');
bad('null', ['manifest'], 'null is correct JSON, and typeof null is "object".');
bad('"Tern"', ['manifest']);
bad([], ['manifest'], 'A list is an object for typeof.');
bad({ crates: [] }, ['ship'], 'The ship is missing.');
bad({ ship: '', crates: [] }, ['ship'], 'A name must not be empty.');
bad({ ship: 7, crates: 'salt' }, ['ship', 'crates'], 'Report every problem, not only the first one. The captain rows back for each answer.');
bad({ ship: 'Tern', crates: {} }, ['crates']);
bad({ ship: 'Tern', crates: [{ label: 'salt', kilos: '40' }, { label: 'tea' }, null, { label: '', kilos: 1 }] },
  ['crates[0].kilos', 'crates[1].kilos', 'crates[2]', 'crates[3].label'], "'40' is a text. Do not repair it, refuse it.");
bad({ ship: 'Tern', crates: [{ label: 'salt', kilos: 0 }, { label: 'tea', kilos: -3 }] }, ['crates[0].kilos', 'crates[1].kilos'], 'Kilos must be more than 0.');
bad('{"ship":"Tern","crates":[{"label":"salt","kilos":1e999}]}', ['crates[0].kilos'],
  'JSON has no word for infinity, but 1e999 is allowed, and JSON.parse makes Infinity of it. One such crate, and every sum of the day is Infinity.');
bad({ ship: 'Tern', crates: [], sealed: 'no' }, ['sealed'], 'The text "no" counts as true in an if.');
bad({ ship: 'Tern', crates: [], sealed: null }, ['sealed'], 'null is not the same as missing.');

const extra = plain(read('{"ship":"Tern","crates":[{"label":"salt","kilos":40,"paid":true}],"approvedBy":"the queen"}'));
same(extra, { ok: true, manifest: { ship: 'Tern', crates: [{ label: 'salt', kilos: 40 }] } }, 'A manifest with the extra fields "approvedBy" and "paid"',
  '  Fields that nobody asked for must not travel on. Build a new object from the parts you have checked.');
