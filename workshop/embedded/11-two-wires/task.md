# Two wires

A temperature sensor hangs on two wires. One is the clock, SCL. The other carries the data, SDA. This is **I2C**. Nobody on the wires can push a line up. Everybody can only pull it down or let go, and a small resistor pulls it up when all have let go.

The code in `task.c` works on Juno's table. In the engine room it reads one good value. After that the sensor holds the data line down, and nothing on these wires answers any more until somebody pulls the plug.

What you need to know:

- A message begins with START (SDA falls while SCL is up) and ends with STOP (SDA rises while SCL is up). `start` and `stop` do that, and they are right. A START in the middle of a message is allowed.
- Bytes go over the line bit by bit. After every byte comes a ninth beat for the answer of the **listener**: 0 means "got it", 1 means "no", or that nobody is there. This is the acknowledge bit, ACK or NACK.
- When you read, you are the listener. After the last byte you want, answer 1. After a 0 the sensor puts the next bit on the line, and if that bit is a 0, it holds SDA down and your STOP cannot happen.
- If the chip restarts in the middle of a read, the sensor still waits with a bit on the line. The cure: let go of SDA, give nine beats of the clock, then a STOP.

Change `i2c_read_register` and what it uses.

1. It reads one register, as it does now, and leaves the wires free: a STOP at the end, both lines up. It returns `I2C_OK`.
2. If any of the bytes you send gets no 0 as an answer, it sends a STOP, leaves `*value` alone and returns `I2C_NO_ANSWER`.
3. If SDA is down before the message begins, it frees the wires with nine beats and a STOP, and then reads as usual.
4. If SDA is still down after that, it returns `I2C_STUCK`. It never waits for ever.

## Why it matters at work
Every phone, laptop and server board has I2C inside: temperature, batteries, fans, displays. "The sensor hangs until the power is cut" is a real and frequent fault, and the nine beats are the known repair, because the chip can restart while the sensor does not. The habit is worth more than the bus: check every answer, clean up on every way out, and put a limit on every wait. (Some sensors also hold SCL down when they need time. That is clock stretching. Ours does not do it.)
