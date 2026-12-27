Build the server first. Read `self.path` with `urllib.parse.urlsplit` and `parse_qs`, because it holds the path and the question in one text. Make one small class for the store, with a lock, a dict of letters and a dict from key to letter. Each server needs its own: hang it on the server object, a handler finds it as `self.server`.
---
In the client, let `send` and `get` both call one method `_call(method, path, body, headers)` that holds the loop over the tries. `urlopen` raises `urllib.error.HTTPError` for every status from 400 up, and it has `.code` and `.headers`. Catch it before `OSError`, because it is one. A line that breaks in the middle of an answer raises `http.client.HTTPException`, which is not an `OSError`.
---
The loop, with holes:

```python
wait = 0
for attempt in range(self.tries):
    if attempt:
        self.sleep(max(wait, 0.2 * 2 ** (attempt - 1) * random.uniform(0.5, 1)))
    wait = 0
    try:
        with urllib.request.urlopen(request, timeout=self.timeout) as answer:
            return json.load(answer)
    except urllib.error.HTTPError as error:
        if ...:              # not worth another try
            raise Refused(...) from error
        wait = ...           # Retry-After, if there is one
    except (OSError, http.client.HTTPException):
        pass
raise Unreachable(...)
```

Make the key with `uuid.uuid4()` before the loop. In the store, looking for the key and storing the letter must happen under one lock.
