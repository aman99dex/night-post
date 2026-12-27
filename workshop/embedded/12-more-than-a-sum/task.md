# More than a sum

The harbour master's cable runs past the big motors, and sometimes a motor flips a few bits on it. So every message ends with a check number. The sender calculates it, the receiver calculates it again, and if the two are different, the message is thrown away.

At the moment the check number is the sum of all bytes. Yesterday `OPEN VALVE 12` arrived as `OPEN VALVE 21`. The sum is the same. Juno closed valve 21 with a wrench and a few short words.

A **CRC** is a better number. It treats the message as one very long number in twos, divides it by a fixed number, and keeps the rest. The division has no carry, so subtracting is `^`. Here is the kind we use, CRC-16/CCITT-FALSE:

- The CRC has 16 bits and begins with `0xFFFF`.
- For each byte: `^` the byte into the **upper** eight bits. Then do this 8 times: look at the highest bit, shift everything one place to the left, and if that highest bit was 1, `^` with `0x1021`.
- There is nothing to do at the end. The CRC of the text `123456789` is `0x29B1`.

Write two functions in `task.c`.

1. `crc16_update(crc, byte)` takes the CRC so far and one more byte, and returns the new CRC. An interrupt can use it for every byte that comes in, without keeping the message.
2. `crc16(data, length)` returns the CRC of a whole message.

## Why it matters at work
Ethernet, ZIP, PNG, SD cards, car networks and Kafka all protect their data with a CRC. It finds every single flipped bit, every pair of flipped bits in a message of less than 4 kilobytes, and every damaged stretch up to the size of the CRC. It does not protect against people: whoever changes the message on purpose can calculate a new CRC. For that you need a signature. When two devices disagree about a CRC, the reason is nearly always the start value or the order of the bits, so always compare with the CRC of `123456789` first.
