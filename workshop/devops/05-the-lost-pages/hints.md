`git reflog` is the diary of `HEAD`: every place it has been, the newest first. `git reflog show main` is the diary of the branch `main`. Where was `main` just before the line "reset: moving to HEAD~3"?
---
`main@{2}` is a normal name for a commit. You can give it to `git log`, `git show`, `git branch`, `git merge` and `git cherry-pick`. Moving `main` back there with `git reset` finds the three pages again, and loses another one. Bring the lost work **to** the commit with the kettle.
---
The two sides split at one commit, so a merge joins them: `git merge --no-edit ...`. A cherry-pick of the range `main..main@{2}` works too. For the branch: `git branch NAME COMMIT` makes a branch at any commit you can name. The diary of a branch is deleted together with the branch, but `HEAD` was there too. Search in `git reflog` for the text of its last commit, and count: `HEAD@{...}`. Mind that `HEAD@{...}` moves one further with everything your script does.
