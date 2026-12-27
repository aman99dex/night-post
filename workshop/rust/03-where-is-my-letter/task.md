# Where is my letter

A blue book in the hall says where every letter is. Since Monday the post office also sends letters back, so there is a new state, `Returned`. Somebody added it to the list of states and went home. Now nothing compiles, and that is the best thing that could happen.

An `enum` in Rust says "one of these, and nothing else". Unlike a Python `Enum`, each kind can carry its own data. `match` takes it apart, and the compiler checks that no kind is forgotten:

```rust
enum Tea { Black, Herbal { plant: String } }

match tea {
    Tea::Black => "black".to_string(),
    Tea::Herbal { plant } => format!("from {plant}"),
}
```

You can match two things at once with a pair, `match (a, b)`, and add a condition: `(Cup { sugar }, Stir) if sugar > 2 => ...`

Open `task.rs`.

1. `notice` gets a line for the new state: `sent back: ` and then the reason.
2. `step` must follow these rules. An event that does not fit the state changes nothing.

| State | Event | New state |
|---|---|---|
| `Waiting` | `Loaded { cart }` | `OnTheRoad` with that cart and 0 tries |
| `OnTheRoad` | `HandedOver { minute }` | `Delivered` at that minute |
| `OnTheRoad` | `NobodyHome` | one try more. The third try sends it back, reason `nobody home` |
| `OnTheRoad` | `Refused` | `Returned`, reason `refused` |

## Why it matters at work
Orders, payments, jobs and connections all have states. With three yes or no fields (`is_paid`, `is_sent`, `is_cancelled`) there are eight combinations, and most of them make no sense. With an enum, the nonsense cannot be written down. And when a new state arrives a year later, the compiler lists every place that has to think about it, as long as nobody wrote `_ =>` to keep it quiet. Python has a `match` too, but the program stays silent about a forgotten case.
