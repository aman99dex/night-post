import { same } from './kit.ts';
import { cargo, sign, waits } from './task.ts';

same(sign('Tern', 4), 'Tern: berth 4', "sign('Tern', 4)");
same(sign('Tern', null), 'Tern: outside', "sign('Tern', null)");
same(sign('Tern', undefined), 'Tern: ask again', "sign('Tern', undefined)", '  undefined means that nobody has asked yet. That is not the same as null.');
same(sign('Gull', 0), 'Gull: berth 0', "sign('Gull', 0)", '  Berth 0 is a real berth. Which question sends it the wrong way?');

same(cargo('salt'), 'salt', "cargo('salt')");
same(cargo(['salt', 'rope']), 'salt, rope', "cargo(['salt', 'rope'])");
same(cargo([]), 'nothing', 'cargo([])', '  An empty list is an object like any other, so it counts as true in an if. Python sees that differently.');
same(cargo(''), 'nothing', "cargo('')");
same(cargo({ crates: 40, of: 'tea' }), '40 x tea', "cargo({ crates: 40, of: 'tea' })");
same(cargo({ crates: 0, of: 'tea' }), 'nothing', "cargo({ crates: 0, of: 'tea' })");
same(cargo(null), 'nothing', 'cargo(null)', '  typeof null is "object". It is a mistake from 1995 that nobody may repair any more.');

same(waits(30), 30, 'waits(30)');
same(waits(), 15, 'waits()');
same(waits(null), 15, 'waits(null)');
same(waits(0), 0, 'waits(0)', '  0 minutes is an answer: this captain does not wait. Only a missing answer becomes 15.');
