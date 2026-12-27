Read the documentation of `proxy_pass` for two cases: with a path after the address, and without. `http://127.0.0.1:9001` hands the path on as it came. With `http://127.0.0.1:9001/` nginx replaces the part that the `location` has matched. The slash at the end of the `location` matters for the same reason, and for the bees.
---
Values for headers: `$host`, `$scheme`, `$remote_addr`. `$proxy_add_x_forwarded_for` keeps what the caller sent and adds the address at the end. That is right behind another proxy that you trust, and wrong at the front door.

A photo is refused by nginx before anybody else sees it: `client_max_body_size` is 1 MB if you say nothing.
---
A WebSocket starts as a normal request with a wish. nginx does not hand that wish on by itself:

```nginx
proxy_http_version 1.1;
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection "upgrade";
proxy_read_timeout ...;
```

One surprise: `proxy_set_header` lines of the `server` count in a `location` only if that `location` has **no** `proxy_set_header` of its own. One line of its own, and all the others must be written there again.
