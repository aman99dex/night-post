# Everybody starts at once

The library of Corvin Ash runs four programs with Docker Compose. Every evening Corvin types `docker compose up`, and every evening three of the four fall over. Corvin types it again. The second time it works. Corvin has seen one fire and does not like things that work the second time.

- `db` is PostgreSQL. It starts at once, but it needs a while before it **answers**: 8 seconds on a normal evening, up to 45 seconds after a power cut.
- `migrate` makes the tables and ends after 4 seconds with exit code 0. It gives up at once when `db` does not answer.
- `api` needs `db` and finished tables, or it gives up at once. It answers 3 seconds after its start.
- `desk` needs an `api` that answers, or it gives up at once.

Change `task.yml` so that everybody waits for what they need, and nobody crashes on the way, on both kinds of evening. Do not guess times with `sleep`: measure health instead.

Two facts about the images: `postgres` contains `pg_isready`, which ends with 0 when the database answers. `ledger` has no curl and no wget, but it contains `health.py`: `python health.py` ends with 0 when the api answers on port 8080.

Leave the volume, the secret and the names as they are. The check plays both evenings and shows you what happens. It does not need Docker.

## Why it matters at work
"Started" and "ready" are different things, in Compose, in Kubernetes and in every cloud. Most "it fails in CI, and works when I run it again" stories are a program that asked too early. In production you also need retries inside the program, because a database can disappear later, too. Health checks are for the order at the start.
