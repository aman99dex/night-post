# Anything you can write on

Lotte Finch writes manifests: one line for each crate. The function wants a file. Today somebody asks for the manifest over the wire, somebody else wants it in the test, and the harbour office wants each line to begin with a stamp. "It is the same ink," says Lotte. "Why does it matter what I write on?"

In Python you would hand over anything that has a `write`, and find out at midnight if it fits. In Go you name what you need, as an **interface**:

```go
type Writer interface {
	Write(p []byte) (n int, err error)
}
```

This one is `io.Writer`. A file, a network connection, a `bytes.Buffer`, an HTTP answer and a gzip stream all have this method, so all of them **are** writers. Nobody writes `implements`. The compiler looks at the methods.

In `task.go`:

1. `WriteManifest` accepts every writer. When writing fails, it stops and returns the error.
2. `Stamper` is a writer that stands in front of another one. It puts its stamp at the beginning of **every line**. The text comes in pieces of any size: many lines at once, half a line, or nothing. No stamp is written before the first byte of its line is there.

The rules of `io.Writer`, which every writer must keep:

- return the number of bytes **of p** that were taken. Less than `len(p)` needs an error
- do not change `p`, and do not keep it after returning

`bytes.Buffer`, `bytes.IndexByte` and `append` are good helpers.

## Why it matters at work
Small interfaces are the heart of Go. A function that asks for an `io.Writer` can be tested without a disk, compressed, encrypted and counted, without a change. The habit has a short name: accept interfaces, return structs. And the wrong count from `Write` is a classic fault. Everything seems fine, until somebody uses `io.Copy`, and it stops with "short write" or "invalid write result".
