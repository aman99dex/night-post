# The log book

A letter to Fenn never arrived. Agnes Thorne opens the log book to find out why. It says `Error: 'Fenn'`. No time, no letter number, no place in the code. Above it somebody copied the secret seal of another letter, for everyone to read.

Open `task.py`. A letter has `id`, `to`, `text` and `seal`. The seal is secret and must never be in the log.

`deliver(letter, carry)` calls `carry(letter)`.

- When it works: one `INFO` record, and `deliver` returns `True`.
- When it raises: one `ERROR` record **with the traceback**, and `deliver` returns `False`.
- Before that, one `DEBUG` record with the text of the letter. Pass the letter's text as an argument, `log.debug('...: %s', letter.text)`, so that no time is spent on it while DEBUG is off.
- Each record carries the number of the letter in a field of its own: `extra={'letter': letter.id}`.
- Use the logger named `post.desk`. No `print`.

`setup(stream)` is called once by the program, not on import. After it, the logger `post` and everything below it writes to `stream`, from `INFO` up, one JSON object per line:

- `time`: ISO 8601 in UTC, for example `2026-12-27T21:04:05.123456+00:00`, from `record.created`
- `level`, `logger`, `message`
- `letter`: only when the record has one
- `error`: the traceback as one text, only when there is one

A second call of `setup` replaces the first one. Otherwise every line would be there twice.

## Why it matters at work
At three in the morning the log is all you have. Lines that a program can read let you ask "everything about letter 17" across many machines. `basicConfig` and other settings belong to the program. A module only asks for its logger with `getLogger` and writes.
