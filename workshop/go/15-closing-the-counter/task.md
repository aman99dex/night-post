# Closing the counter

Lotte Finch opens a new window at the front counter, for the tides. People ask for a harbour, and get the next tide. The first version was written in ten minutes, and it works as long as everybody is quick and polite and nobody ever goes home.

Bring `task.go` to the state in which you would let strangers in. The comments there have the exact rules.

1. **`NewHandler`**: the right status for each case, `application/json`, a limit of 2 seconds for the tides service, and no work for a customer who has left. The text of an error goes to the log and never to the customer.
2. **`NewServer`**: an `http.Server` waits forever by default. Give it limits for slow headers and for quiet connections.
3. **`Serve`**: when `ctx` ends, stop politely. No new requests, finish the old ones, but not longer than `grace`.

Good to know:

- `ServeMux` understands patterns like `"GET /tides/{harbour}"` and answers 405 by itself.
- `r.Context()` ends when the customer hangs up.
- `server.Serve(l)` blocks until the server is closed. `server.Shutdown(ctx)` closes the listener, waits for running requests, and gives up when **its** `ctx` ends.
- In `main` you would write `ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)`, and call `Serve` with this `ctx`.

The check uses `httptest` for the handler, and a small network inside the program for the server, so no port is opened, and minutes take no time.

## Why it matters at work
This file is the skeleton of nearly every Go service, and each line in it was paid for by somebody. The missing header limit is known as Slowloris: one laptop can block a server with slow requests. The goodbye runs at every deploy: Kubernetes sends SIGTERM and gives 30 seconds by default. And an error text in an answer has shown table names, addresses and passwords to strangers more than once.
