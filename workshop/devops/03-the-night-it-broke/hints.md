Look at the output of the search. What did `check-bell` say about the commit that gets the blame? Is that the same complaint as at the newest commit?
---
`git bisect run` reads the exit code of the test. 0 means good. 1 to 124, 126 and 127 mean bad. 125 means: this version cannot be tested, try one next to it. Which code does `check-bell` use for that?
---
Put a small translator between the two. `git bisect run` takes a whole command with arguments:

```bash
git bisect run sh -c './check-bell; code=$?; ...; exit $code'
```

The dots are one line: when the code is 2, make it 125.
