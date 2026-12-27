# Before anyone reads it

Agnes Thorne has a branch `fog-lamps` with good work and a terrible diary: "wip", "test with the real gate", "oops, no key in here", "log", "fix fix". The first commit does not even run. One commit holds the key of the harbour gate, and the next one deletes it. Nell Harrow will review the branch in an hour, and Nell trusts nobody.

Nobody has seen the branch yet, so its history may be written again. Write `task.sh`. It runs inside the repository on `fog-lamps`. Afterwards:

- `fog-lamps` starts at the newest commit of `main`, and has exactly **two** commits on top of it.
- The first is called `Add fog lamps` and changes only `lamps.py`.
- The second is called `Count the lamps in the log` and changes only `log.py`.
- All files are the same as at the end of the old branch, plus the news from `main`.
- `harbour.key` is in no commit of the branch.
- `main` has not moved, you are on `fog-lamps`, and nothing waits to be committed.

The script cannot use an editor, so an interactive rebase does not work here. You need less than you think. (On Ubuntu, write `python3` in the first line.)

```
python make_repo.py
cd practice
git log --oneline --graph --all
```

## Why it matters at work
A reviewer reads commits, and later `git blame` and `git bisect` read them again. "Add fog lamps" helps, "fix fix" does not. Rewriting is fine while the branch is only yours. After you pushed it, use `git push --force-with-lease`, which refuses to overwrite work of a colleague that you have not fetched, and never rewrite a shared branch.

Deleting a secret in a later commit does not remove it: it stays in the history for everybody who clones. And once a secret was pushed, rewriting is not enough either. Change the key.
