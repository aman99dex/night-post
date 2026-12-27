# Paid by the letter

Lowmere is a harbour city. It went quiet, but its houses were left running, and people are coming back. Lotte Finch keeps the front counter. She has seen every kind of request. Today a captain wants a new name on his ship, and the painter is paid by the letter.

For the *Tern* the bill is right. For the *Möwe* it says five letters. The captain has counted, and he has counted again on his fingers.

Open `task.go`. Make `Letters` return the number of letters.

- `Letters("Tern")` gives `4`
- `Letters("Möwe")` gives `4`

If you come from Python, this is the Go you need today:

- `func Letters(name string) int` takes a string and returns an int. The type stands behind the name.
- A name that begins with a capital letter can be used from other packages. A small letter means private. There is no `public` and no `_name`.
- `count := 0` makes a new variable, `count = 1` changes one that exists. Every variable and every import must be used, otherwise the program does not compile.
- `for i, letter := range name { ... }` walks over a text or a list. There is only `for`, no `while`.
- Imports stand below the line with `package`: `import "strings"`.

The check compiles your file with `check_test.go` and runs it. That file is a normal Go test, and you may read it. In the folder of your copy, `go test` works too. `fmt.Println` helps you to look at things.

**The very first check takes longer**, because Go builds its own library once. If it says so, save the file again. All later checks take a few seconds. The library stays in a folder `workshop-go-` with your name, about 200 MB, where your system keeps temporary files. Delete it when you are done with the track.

## Why it matters at work
Python counts characters, Go counts bytes. Both are right about different things: a disk, a network and a `VARCHAR` in some databases count bytes, and people count letters. Cutting a Go string in the middle of a letter gives broken text, and limits like "at most 20 characters" are checked wrongly in this way every day.
