import { need, same, stop } from './kit.ts';
import { Bells } from './task.ts';

type Harbour = { arrived: [ship: string, berth: number]; storm: [] };
{
  const bells = new Bells<Harbour>(), heard: string[] = [];
  same(bells.ring('storm'), 0, "ring('storm') without listeners", '  ring gives back how many have heard the bell.');
  bells.on('arrived', (ship, berth) => heard.push(`first ${ship} ${berth}`));
  const off = bells.on('arrived', ship => heard.push(`second ${ship}`));
  same(bells.ring('arrived', 'Tern', 4), 2, "ring('arrived', 'Tern', 4) with two listeners");
  same(heard, ['first Tern 4', 'second Tern'], 'What they have heard');
  need(typeof off === 'function', 'on should give back a function that takes this listener away again.');
  off(); off(); heard.length = 0;
  bells.ring('arrived', 'Gull', 0);
  same(heard, ['first Gull 0'], 'What is heard after the second listener has left', '  It left twice, by mistake. The second time should do nothing.');
}
{
  const bells = new Bells<Harbour>();
  let rung = 0;
  const same2 = () => { rung++; }, off = bells.on('storm', same2);
  bells.on('storm', same2);
  bells.ring('storm');
  same(rung, 2, 'The same function was added twice. How often it was called');
  off(); rung = 0; bells.ring('storm');
  same(rung, 1, 'One of the two was taken away. How often the function was called after that', '  Each call of on gives a function for exactly its own place.');
}
{
  const bells = new Bells<Harbour>(), heard: string[] = [];
  bells.once('storm', () => { heard.push('once'); if (heard.length < 5) bells.ring('storm'); });
  bells.ring('storm'); bells.ring('storm');
  same(heard, ['once'], "What a once listener has heard. It rings the same bell again while it is called", '  Take it away first, then call it.');
  const echo = new Bells<Harbour>(), twice: string[] = [];
  let again = true;
  echo.on('storm', () => { if (again) { again = false; echo.ring('storm'); } });
  echo.once('storm', () => twice.push('once'));
  echo.ring('storm');
  same(twice, ['once'], 'What a once listener has heard, when a listener before it rings the same bell again',
    '  The second ring has already called it. The first ring still has it in its old list. The listener itself must know that it has had its turn.');
  const off = bells.once('storm', () => heard.push('late'));
  off(); bells.ring('storm');
  same(heard, ['once'], 'What is heard when a once listener left before the bell was rung');
}
{
  const bells = new Bells<Harbour>(), heard: string[] = [];
  const offA = bells.on('storm', () => { heard.push('a'); offA(); });
  bells.on('storm', () => { heard.push('b'); if (heard.length < 20) bells.on('storm', () => heard.push('new')); });
  bells.on('storm', () => heard.push('c'));
  bells.ring('storm');
  same(heard, ['a', 'b', 'c'], 'What is heard when a leaves and b invites somebody, both while the bell rings',
    '  Whoever was there when the bell began hears it, exactly once. Who comes in the meantime hears the next one. A loop over a list that changes on the way cannot do that.');
  heard.length = 0; bells.ring('storm');
  same(heard, ['b', 'c', 'new'], 'What is heard at the next ring');
}
{
  const bells = new Bells<Harbour>(), heard: string[] = [], e1 = new Error('my hat'), e2 = new Error('my foot');
  bells.on('storm', () => { throw e1; });
  bells.on('storm', () => heard.push('b'));
  bells.on('storm', () => { throw e2; });
  bells.on('storm', () => heard.push('d'));
  let caught: unknown;
  try { bells.ring('storm'); } catch (e) { caught = e; }
  same(heard, ['b', 'd'], 'Who has heard the storm, when the first and the third listener throw an error', '  One clumsy listener must not make the others deaf.');
  if (!caught) stop('Two listeners threw an error, and ring said nothing. An error that disappears is worse than one that is loud.');
  need(caught instanceof AggregateError, `When listeners fail, ring should throw an AggregateError after everybody has heard the bell. It threw ${caught}.`);
  same(caught.errors, [e1, e2], 'The errors in the AggregateError');
}
{
  const bells = new Bells<{ toString: []; constructor: [] }>();
  let rung = 0;
  try {
    bells.on('toString', () => { rung++; }); bells.ring('toString'); bells.ring('constructor');
  } catch (e) { stop('A bell with the name toString breaks the code:', `  ${e}`, '  Every ordinary object {} has things called toString and constructor from birth. A Map, or Object.create(null), is really empty.'); }
  same(rung, 1, "How often a listener for the bell 'toString' was called");
}
