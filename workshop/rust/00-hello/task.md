# Name on the label

The label printer in the back room works again. It prints the same label for everybody, and nobody in the valley is called `{name}`.

Open `task.rs`. Make `label` return the text `To: ` followed by the name it was given.

- `label("Bram")` gives `To: Bram`
- `label("")` gives `To: unknown`

## Why it matters at work
In Rust, a text in quotes is only a text. The braces mean something only inside a macro such as `format!` or `println!`. You will build log lines, web addresses and error messages this way every day.
