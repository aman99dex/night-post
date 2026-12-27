Only one word must change in the signature of `WriteManifest`. For the error: `fmt.Fprintf` returns two values, and the second one is thrown away today.
---
The `Stamper` must remember something between two calls: are we in the middle of a line, or at the start of one? Build the whole new text in a buffer first, and write it with one call at the end.
---
```go
var out []byte
for _, b := range p {
	// at the start of a line? then the stamp comes first
	out = append(out, b)
	// and are we at the start of a line now?
}
```

Then one `Write` with `out`. When it fails, how many bytes of `p` are safely on the paper? Nobody knows, so say 0. And when it works, think about what `io.Copy` wants to hear: a number about `p`, and not about `out`.
