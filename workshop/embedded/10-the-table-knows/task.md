# The table knows

The boiler had a leak. The engine stopped, the horn sounded, everything as it should be. Then somebody pressed START, and the fire went on again under a leaking boiler. "The code did what the button said," said the code's author. "The button does not know that there is a leak," said Juno.

What an event means depends on the state. So write down all states, all events, and what happens where they meet:

| State | Event | Do, in this order | New state |
|---|---|---|---|
| `COLD` | `START` | `burner(true)` | `HEATING` |
| `COLD` | `LEAK` | `horn()` | `FAULT` |
| `HEATING` | `HOT` | `valve(true)` | `RUNNING` |
| `HEATING` | `STOP` | `burner(false)` | `COLD` |
| `HEATING` | `LEAK` | `burner(false)`, `horn()` | `FAULT` |
| `RUNNING` | `STOP` | `valve(false)`, `burner(false)` | `COLD` |
| `RUNNING` | `LEAK` | `valve(false)`, `burner(false)`, `horn()` | `FAULT` |
| `FAULT` | `RESET` | nothing | `COLD` |

Everything that is not in this table changes nothing and does nothing.

Write `engine_next(now, event)` in `task.c`. It does the actions and returns the new state. The event comes over a cable, so it is an `int` and can be any number, also one that is no event at all. Such a number does nothing.

You can solve it with many `if`. Try it with an array instead: `static const` and two dimensions, the state and the event. In C you can put functions into an array.

## Why it matters at work
Payment flows, connections, orders, door locks and traffic lights are state machines, whether the code admits it or not. When it does not, there are six flags, and nobody knows which of the 64 combinations can happen. A table can be read by the person who knows the engine, and a test can walk through every cell of it. Yours does.
