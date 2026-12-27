# The lost pages

Pim Vesper wanted to throw away an experiment in another folder. In the wrong folder, Pim typed `git reset --hard HEAD~3`, and three commits were gone from `main`. Pim filled the kettle, wrote that down in a new commit, and then deleted a branch "to make it tidy": `git branch -D night-bell`. The branch was never merged. Then Pim stopped laughing.

Git has not forgotten anything yet. Write `task.sh`. It runs inside the repository and brings everything back:

- `main` has the work of the three lost commits again: "New spring for the tower clock", "A second hand for Fern Gate", "Oil the clocks before winter".
- `main` also keeps the commit "Fill the kettle", which was made after the accident.
- The branch `night-bell` exists again. It points at the commit where it was: "Ring the night bell twice".
- In the end you are on `main`, and no change waits to be committed.

Look around first. Your script must not contain a hash, because the check makes the same accident again with new hashes. Positions such as `main@{1}` are the same there. (On Ubuntu, write `python3`.)

```
python make_repo.py
cd practice
git log --oneline
git reflog
git reflog show main
```

## Why it matters at work
Sooner or later somebody deletes the wrong branch or resets too far, and the room goes quiet. A commit stays in the repository for weeks after no branch points at it (by default the reflog keeps 30 days for commits the branch no longer reaches, and 90 days for the others). The reflog is only on the computer where the work was done, and it knows nothing about changes that were never committed. So: commit early, and look at `git reflog` before you panic.
