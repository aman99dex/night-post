import { readManifest } from './task.ts';

const reading = readManifest('{}');
// say: The result should be a union with the tag ok, so that nobody can touch the manifest before asking.
// @ts-expect-error
reading.manifest;
// say: After if (reading.ok), the manifest has a ship (string) and crates with label (string) and kilos (number).
if (reading.ok) { const m: { ship: string; crates: { label: string; kilos: number }[]; sealed?: boolean } = reading.manifest; void m; }
// say: Without ok, there are problems: string[].
else { const p: string[] = reading.problems; void p; }
