# The list with a hole

Each office of the night post keeps its letters in a bucket in the cloud, and Terraform makes the buckets. There were four offices: `hollin`, `fern-gate`, `harbour`, `mill`. Fern Gate closes, its bucket is empty and may go. So Isolde Fenn took one name out of the list, ran `terraform plan`, and asked her question: "how many?" The answer is in `plan.txt`. Nobody said yes yet. Read it now, before you go on.

`task.tf` is her file. `office/main.tf` is the module, do not change it. Change `task.tf` so that the plan is boring:

- One office is destroyed: `fern-gate`.
- `hollin`, `harbour` and `mill` stay exactly as they are. Not made again, not changed.
- Next year, when another office closes, taking its name out of `offices` must be enough.

There is one more thing in the plan. One night Nell Harrow changed the harbour by hand in the console: letters are kept for 365 days there, because an auditor asked for it. That was right, and nobody wrote it down. Terraform knows only the 30 of the module. Keep 365 for `harbour`, and 30 for the others.

You cannot run commands against the state here. What moves, moves in the file. The check reads your file, compares it with the state and prints a short plan. It counts whole offices, and `plan.txt` counts the two resources of each. It is a small model and does not need Terraform.

## Why it matters at work
"Plan: 4 to add, 0 to change, 6 to destroy" is the last line between you and a bad day. Reading a plan is a skill: look for `destroy` and `must be replaced` first, and ask of every `~` whether a person did that for a reason. Changes by hand are called drift. Either the code learns them, or the next apply removes them. And `count` over a list of names is one of the oldest traps in Terraform.
