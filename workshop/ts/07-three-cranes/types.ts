import { mapLimit } from './task.ts';

type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false;
// say: The types should stay as they are: mapLimit over number[] with work that gives Promise<string> is Promise<string[]>.
const lengths = mapLimit([1, 2], 2, async (n, i) => (n + i).toFixed()); const right: Same<typeof lengths, Promise<string[]>> = true; void right;
