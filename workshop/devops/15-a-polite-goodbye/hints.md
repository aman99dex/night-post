`signal.signal(signal.SIGTERM, function)` calls your function when the signal comes. Python runs it in the main thread, **between** two lines of what the main thread is doing. So it should do almost nothing: set a `threading.Event`, and return.
---
`server.shutdown()` waits until `serve_forever` has ended. If both live in the main thread, each waits for the other, for ever. Let `serve_forever` run in a thread of its own, and let the main thread wait for the event. Then the main thread can do the goodbye step by step.
---
`server.server_close()` waits for the requests that are not finished, but only if their threads are not daemon threads. `ThreadingHTTPServer` makes daemon threads, and those die with the program:

```python
class Server(ThreadingHTTPServer):
    daemon_threads = False
```

The order in `main`: wait for the event, sleep for `drain`, `shutdown()`, `server_close()`. And `/ready` looks at the same event.
