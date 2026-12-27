import { same } from './kit.ts';
import { total } from './task.ts';

same(total([12, 30, 5]), 47, 'total([12, 30, 5])', '  Look at what is added in each round. A console.log inside the loop shows it.');
same(total([7]), 7, 'total([7])');
same(total([]), 0, 'total([])', '  An empty pier weighs nothing.');
