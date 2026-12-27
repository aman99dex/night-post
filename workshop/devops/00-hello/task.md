# The bell that always says yes

Every evening a small script builds the new timetable, publishes it and rings the bell. Yesterday the build broke. The script published the broken timetable and rang the bell anyway.

Open `task.sh`. It runs `./build`, then `./publish`, then prints `published`. Change it so that it stops at the first step that fails, and ends with an exit code that is not 0.

When every step works, it must still do all three things.

## Why it matters at work
Bash goes on after an error unless you tell it not to. Build servers look only at the exit code of a script. A deploy script that hides a failed step ships broken software and shows a green mark.
