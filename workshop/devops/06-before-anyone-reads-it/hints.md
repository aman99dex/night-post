You do not have to repair the five commits. Only the last state of the files is good, so keep the files and throw the diary away. Which command moves a branch to another commit and leaves your files as they are?
---
`git reset SOMEWHERE` (without `--hard`) moves the branch and keeps your files. After it, all your work is one big uncommitted change, and you commit it again in good portions.

But where to? If you go to `main` directly, your files do not have the tides that are new on `main`. For git that looks as if **you** deleted them. Bring your branch up to date first.
---
```bash
git rebase main
git reset main
git add ...
git commit -m "Add fog lamps"
```

And then the same for the second file. `git status` should be quiet at the end.
