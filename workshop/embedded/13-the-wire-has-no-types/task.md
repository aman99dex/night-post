# The wire has no types

Every pump in Lowmere sends a report. The harbour master's machine is another make than ours, and both sides have agreed on this order of bytes:

| Byte | What |
|---|---|
| 0 | always `0xA7`, so that a reader knows where a report begins |
| 1, 2 | number of the pump, 16 bits |
| 3, 4 | temperature in tenths of a degree, 16 bits **with a sign** (two's complement) |
| 5 to 8 | serial number, 32 bits |
| 9 | length of the name, 0 to 12 |
| 10 and on | the letters of the name, without a 0 at the end |

In every number the **high byte comes first**. That is big-endian, also called network order. Your laptop and most small chips keep the low byte first.

The first version of the code copied the struct from memory to the wire. It worked between two chips of the same kind. The harbour master got pump 1792 instead of pump 7, the serial number at the wrong place, and gaps in between.

Write both functions in `task.c`.

1. `report_write(r, out, room)` writes a report and returns how many bytes it has. If `out` has not enough `room`, it writes nothing and returns 0.
2. `report_read(in, length, r)` fills in `*r` and returns `true`. The name in the struct ends with a 0.
3. `report_read` returns `false` and leaves `*r` alone when something is not right: too few bytes, a wrong first byte, a name that is too long, or bytes missing or left over at the end. It never looks at a byte behind `length`.

The bytes can begin at any address, also an odd one. The check watches for undefined behaviour.

## Why it matters at work
Between two machines there are only bytes. A struct is how one compiler likes to lay things out: with gaps, with its own order, and different on the next machine. Rule 3 is security. In 2014 the bug Heartbleed let anybody read pieces of memory from a large part of the world's web servers, because a program believed the length that was written in a message. Exchanges send their market data in formats like this one, and reading them quickly and safely is a whole job.
