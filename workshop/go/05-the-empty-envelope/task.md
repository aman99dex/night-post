# The empty envelope

The inspector looks at the *Tern*. A flag, two lamps, everything in order. He hands Lotte Finch an envelope, as always when there is a problem. She opens it. It is empty. By her rule an envelope means trouble, so the *Tern* has to wait. This has happened to every good ship since Monday.

An interface value in Go, like `error`, has two parts: a **type** and a **value**. Think of an envelope with a label. It is equal to `nil` only when **both** parts are missing.

```go
var problem *Problem      // a pointer that is nil
var err error = problem   // label "*Problem", inside: nil
err == nil                // false
```

The same thing waits in the second half of the file, and there it does not only confuse. It panics.

Repair `task.go`.

1. `Inspect` returns an error that is really `nil` for a ship without faults, and a `*Problem` with all its faults for the others.
2. `Greet` rings the bell by day, and only says the name by night.

`Arrive` is right as it is. Its question `bell != nil` is the normal way to ask. The fault is made by those who fill the envelope.

## Why it matters at work
This one is in the official Go FAQ ("Why is my nil error value not equal to nil?"), and it is asked in nearly every Go interview. It appears when a function uses its own error type as a variable or as a result, and when somebody hands a missing logger, cache or metrics client to a function that takes an interface. The rule: functions return the type `error`, and say `return nil` with that word.
