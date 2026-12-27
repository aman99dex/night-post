# The night it broke

At midnight the tower bell of the clockmaker Pim Vesper should ring twelve times. It rings zero times. Pim laughed for a minute and then showed the history: 17 commits, every one of them touches the bell, and the messages say "Oil the wheel". At the tag `good-night` the bell was right. At the newest commit it is wrong.

`task.sh` lets git find the commit that broke it, with a search by halves: `git bisect run`. It names the wrong commit, and it does so with full confidence. Fix it:

- The last line of the output is the full hash of the first commit with the broken bell.
- At the end the repository is on `main` again, with no bisect going on.
- Do not ring every version. `./check-bell` may be asked 8 times at most.

Look at it with your own eyes first. This makes the repository in a folder `practice`. The check uses a new one, with other hashes. (On Ubuntu, Python is called `python3`.)

```
python make_repo.py
cd practice
./check-bell; echo "exit code $?"
bash ../task.sh
```

Read `check-bell` too. It is short, and it has three exit codes.

## Why it matters at work
"It worked last month" is a search problem. Among 1,000 commits, bisect needs about 10 tests, and it does not care how strange the messages are. In a real history some commits do not even build. The search must be told the difference between "wrong" and "I cannot say", or it blames an innocent colleague.
