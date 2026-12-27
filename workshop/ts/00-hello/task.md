# The scale that writes

Lowmere is a harbour city. It went quiet, but its houses were left half finished and running, and people are coming back. In the house of the translators, Yara Quist means exactly what she says, and she expects the same from a program. This track is her house.

Three crates stand on the pier: 12, 30 and 5 kilos. The slip from the scale says `0012`. Nobody knows what a harbour should do with that.

Open `task.ts` and repair `total`. It must return the sum.

- `total([12, 30, 5])` gives `47`
- `total([])` gives `0`

If you come from Python, this is what you need today:

- TypeScript is JavaScript with types written next to the names: `weights: number[]` is a list of numbers, and the `number` behind the brackets is what comes back.
- **Two programs look at your file.** The compiler `tsc` reads the types and never runs anything. Node runs the file and never reads the types: it wipes them out and goes on. So a program with a type error can still run, and do nonsense.
- `const` is a name that is never set again, `let` is one that may be. There is no `var` in new code.
- `===` compares. Never use `==`, it converts things first, and `0 == ''` is true.
- `function add(a: number, b: number) { ... }` and `const add = (a: number, b: number) => a + b` are two ways to write a function.
- `` `Tern: ${n}` `` is an f-string. `console.log` is `print`.

The check asks both programs. `check.ts` holds the questions, and you may read it. Your editor shows the compiler errors while you type, if it knows TypeScript (VS Code does).

## Why it matters at work
The types are gone when the program runs. That surprises everybody once, usually on the day when a number arrives from outside as a text and `1 + '1'` becomes `'11'`. The compiler checks what you wrote. It cannot check what other people send you. Both halves come back in this track.
