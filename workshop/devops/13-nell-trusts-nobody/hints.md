Compare the two events in the documentation. `pull_request` from a fork gets a token that only reads, and no secrets. `pull_request_target` runs with the rights of your own repository. Then the `ref` in the checkout is not needed any more, either.

`permissions` at the top counts for each job that has no `permissions` of its own.
---
`${{ ... }}` inside `run` is pasted into the script **before** the shell starts. An environment variable is not: the shell reads it as a value.

```yaml
- run: echo "Checking $TITLE"
  env:
    TITLE: ${{ github.event.pull_request.title }}
```

A cache is written once for each key and then never again. So the key must contain everything that should make a new one.
---
The shape of the matrix:

```yaml
strategy:
  fail-fast: false
  matrix:
    python: ["3.13", "3.14"]
```

And then `${{ matrix.python }}` where the version stood. For the cache, `hashFiles('requirements.txt')` gives a text that changes with the file. Or delete the cache step, and look what `cache:` does in `actions/setup-python`. `publish` needs an `if:` that looks at `github.ref`.
