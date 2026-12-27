What is the exit code of a script? It is the exit code of its last command. Here that is `echo`, and `echo` always works.
---
You can check every step by hand with `||`, or change one setting of bash for the whole script.
---
Look up `set -e` in `help set`. Many teams start every script with `set -euo pipefail`. It goes before the first step.
