`depends_on: [db]` means: start me after the container of `db` was started. It says nothing about whether the database answers. There is a longer form of `depends_on` that has a `condition`.
---
Two parts belong together. `db` gets a `healthcheck`, and `migrate` waits for it:

```yaml
depends_on:
  db:
    condition: service_healthy
```

`migrate` is not a server. It ends. For that there is a third condition, besides `service_started` and `service_healthy`. Its name begins with `service_completed`.
---
```yaml
healthcheck:
  test: ["CMD", "pg_isready", "-U", "ledger", "-d", "ledger"]
  interval: 2s
  timeout: 3s
  retries: 5
  start_period: 60s
```

Failures inside `start_period` do not count. Without it, 5 failures in a row make the container unhealthy after about 10 seconds, and after a power cut that is too early. Who else needs a `healthcheck`, so that `desk` can wait for it?
