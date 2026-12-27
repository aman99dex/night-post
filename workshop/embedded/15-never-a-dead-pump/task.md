# Never a dead pump

Every pump in Lowmere gets its new program over the cable. The first time, the power went off in the middle. The pump started half a program, and half a program does nothing. Juno had to swim to it.

Since then each pump has two **slots** for programs. The new one always goes into the slot that is not running. A tiny program runs first after every start and decides which slot to use. That is the **bootloader**, and it can never be repaired over the cable. It has to be right.

This is what a slot has in front of its program:

| Field | Meaning |
|---|---|
| `magic` | `SLOT_MAGIC` when somebody has written a program here |
| `version` | a higher number is newer |
| `size` | bytes in `program`, 1 to `SLOT_SPACE` |
| `crc` | `crc32` of these bytes |
| `confirmed` | 0 when the program has once run well and said so. Before that it is `0xFFFFFFFF`. Only 0 counts as confirmed |
| `tries` | the lowest three bits are three tries. A 1 is a try that is left |

The memory is flash. Empty flash is full of ones. A program can turn a 1 into a 0 with `flash_clear`, but not back, except by erasing the whole slot. That is why a used try is a bit that goes from 1 to 0.

Write `boot_choose()` in `task.c`. It returns 0 or 1, the slot to start.

1. A slot is healthy when `magic`, `size` and `crc` are right. Any field can hold rubbish, because the power may have gone off at any moment.
2. A healthy slot that is not confirmed and has no try left is out. It had its chance three times.
3. Of the slots that remain, take the one with the higher version.
4. If that slot is not confirmed, use up exactly one of its tries before you return. If it crashes, you will be asked again, and nobody else will have counted.
5. If no slot remains, return -1. The pump then waits for a new program over the cable.

## Why it matters at work
Phones, cars, routers and satellites update themselves like this. In the server world it is called blue and green, or canary and rollback, and the idea is the same: keep the old version, try the new one, let it prove itself, and go back without asking anybody. The CRC finds accidents, not attackers. A real bootloader also checks a signature, so that only the maker can write programs, and its check number covers the version too.
