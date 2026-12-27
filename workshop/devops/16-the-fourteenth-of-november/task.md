# The fourteenth of November

On the night of the 14th of November, one in seven requests for letters failed. After about 20 minutes Nell Harrow changed one number, and it stopped. Now it is morning. Everybody has a theory, and Joss Merrin has already written his into the report.

The evidence lies in the folder `evidence`:

```
alerts.txt               what rang, and when
changes.txt              every change of that night
kubernetes-events.txt    what the cluster did
letters-api.log          a sample of the log
database.txt             the settings of PostgreSQL, and its log
metrics.csv              one line for each minute
```

Correct the report in `task.txt`. Eight facts, and each can be proved:

- `started`: the first minute in which requests failed because of **this** trouble, like `01:30`.
- `refused_by`: who said no? One of `site`, `letters-api`, `database`, `kubernetes`.
- `change`: the number of the change that made the trouble possible, like `d-400`.
- `trigger`: that change was fine for a while. What turned it into an outage? One of `new-version`, `slow-query`, `more-pods`, `full-disk`, `bad-letter`.
- `connections_wanted`: how many connections to the database could all programs together open at the worst moment, going by their settings?
- `connections_free`: how many can programs have at most? They do not log in as superuser.
- `failed_requests`: how many requests failed because of this trouble, all together?
- `pool_size`: the largest `DB_POOL_SIZE` that is safe when all 12 pods run.

The check says which lines are not right yet, and where to look. Do not guess: find the line in the evidence first.

## Why it matters at work
In real incidents the cause is rarely the last change before the alarm. A setting can be wrong for half an hour, or half a year, before something else makes it hurt: here a limit for each pod, multiplied by a number that grows by itself. Good reports separate the change, the trigger and the symptom, use times and numbers, and blame no person. "Tell me about an outage" is a question in almost every interview, and this is how to tell it.
