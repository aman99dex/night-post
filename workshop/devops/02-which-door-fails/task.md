# Which door fails

The night post has a web server now, and each door of it is a path: `/letters`, `/parcels`, `/stamps`. Some answers in the log are errors of the server. Agnes Thorne wants to know which doors fail most. The script she got names the same door twice and finds three errors in the whole night. She says "probably not", and she means a number.

`night.log` lies next to your file. One line looks like this:

```
10.0.4.7 - - [14/Nov/2026:02:11:09 +0000] "GET /letters?page=2 HTTP/1.1" 502 157 "-" "courier/2.1" 0.301
```

The fields are: address, two names that are never known, time, the request, the **status**, the size of the answer in bytes, where the caller came from, the program of the caller, and the seconds it took.

Fix `task.sh`. It runs as `task.sh LOGFILE` and prints the three paths with the most answers with a status from 500 to 599. On another night it could look like this:

```
12 /bells
5 /stamps
2 /letters
```

- The count, one space, the path. The highest count comes first. For equal counts, the path that is first in the alphabet comes first.
- The path is counted without the part after `?`.
- Fewer than three failing paths: print what there is. None at all: print nothing, and end with exit code 0.

## Why it matters at work
In the first minutes of an incident you often have a shell and a log, and nothing else. `awk | sort | uniq -c | sort -nr | head` answers "who, what, how often" in one line on almost every Linux machine. The same line gives wrong numbers just as fast, if the pattern catches a size or an address instead of a status.
