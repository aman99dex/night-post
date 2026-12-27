# The reason on the slip

A ship that finds no berth gets a slip with the reason. The slip goes from hand to hand, and everybody writes a line on top. When it reaches Lotte Finch, she must know what to do: wait, unload, or ask further. The slips read beautifully. But every captain hears the same thing: "Please ask Lotte."

Go has no exceptions for this. A function returns its error as the last value, and the caller looks at it at once:

```go
berth, err := FindBerth(ship)
if err != nil {
	return 0, err
}
```

An error is any value with a method `Error() string`. `port.go` has two kinds: `ErrFull` is one fixed value, and `DepthError` is a type with numbers inside.

On its way up, an error is **wrapped**: `fmt.Errorf("docking %s: %w", name, err)` puts text in front and keeps the old error inside. The verb `%w` does that. `%v` writes the same text, and throws the error away.

Repair three functions in `task.go`.

1. `Dock` names the ship in the error, and the reason can still be found inside.
2. `Answer` finds the reason, no matter how many lines are on top of it.
3. `DockAll` tries **every** ship, and returns all errors together as one, or nil when there were none.

The tools, from the package `errors`:

| Call | Question |
|---|---|
| `errors.Is(err, ErrFull)` | is this value somewhere inside? |
| `deep, ok := errors.AsType[DepthError](err)` | is an error of this type somewhere inside? Give it to me. New in Go 1.26. Older code uses `var deep DepthError` and `errors.As(err, &deep)` |
| `errors.Join(a, b)` | makes one error out of several. Leaves out the ones that are nil, and gives nil when all are nil |

## Why it matters at work
In Python, `raise ... from` keeps the cause for the reader. In Go the cause is for the program: whether to answer 404 or 500, whether to try again, whether to wake somebody up. One `%v` in the middle of the way, and every "not found" becomes a "500". And comparing the text of an error works until somebody improves the text.
