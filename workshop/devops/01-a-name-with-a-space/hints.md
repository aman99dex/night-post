`$(ls $inbox)` gives one long text. Bash cuts it at every space, so `two lamps.txt` becomes two files that do not exist. Is there a way to get the names without making a text first?
---
Put double quotes around every variable: `"$inbox"`. And let bash find the files itself: `for letter in "$inbox"/*`. The star stays outside the quotes, because it should be a pattern.

What does that loop do when the inbox is empty? Try it: `for x in empty-folder/*; do echo "$x"; done`.
---
`shopt -s nullglob` makes a pattern without a match disappear. Then an array holds the files, and knows how many there are:

```bash
shopt -s nullglob
letters=("$inbox"/*)
echo "${#letters[@]}"
```

Loop over it with `for letter in "${letters[@]}"`. The quotes matter there too.
