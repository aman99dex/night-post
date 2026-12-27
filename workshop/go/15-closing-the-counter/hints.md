Go from the top. The handler needs a child of `r.Context()` with a timeout. When `Next` fails, three questions in this order: is it `ErrNoHarbour`? Is it `context.DeadlineExceeded`? Otherwise 500. The header must be set before the body is written.
---
The fields of `http.Server` are `ReadHeaderTimeout` and `IdleTimeout`. For `Serve`, two things can happen: the server stops by itself, or `ctx` ends. `server.Serve` blocks, so it needs a goroutine of its own, and a channel with room for one error.
---
```go
failed := make(chan error, 1)
go func() { failed <- server.Serve(listener) }()
select {
case err := <-failed:
	return err
case <-ctx.Done():
}
```

After that comes `Shutdown`. Which context do you give it? The old one has ended already, and with that one `Shutdown` would give up at once. Make a new one: `context.WithTimeout(context.Background(), grace)`. When `Shutdown` returns an error, somebody is still inside, and `server.Close()` cuts the connection.
