# A name with a space

Every morning a script moves the letters from the inbox to the archive. It worked for years, because every file was called something like `17.txt`. Then Joss Merrin began to name his files like a person: `two lamps.txt`, `[urgent] kettle.txt`. The script now stops in the middle of the pile.

It runs like this: `task.sh INBOX ARCHIVE`. Both are folders, and both may have spaces in their names too. Fix `task.sh`:

- Every file in the inbox moves to the archive, whatever its name is. There are only files in the inbox: no folders, and no names that begin with a dot.
- The archive folder is made when it is not there yet. Letters from earlier days stay in it.
- The last line of output is `moved 3 letters`, with the number of letters moved **today**.
- An empty inbox is a quiet day, not an error: `moved 0 letters`, exit code 0.

To try it by hand, make two folders with a few files and run `bash task.sh "my inbox" "my archive"`.

## Why it matters at work
Bash cuts every variable without quotes into words, and then treats `*`, `?` and `[...]` in those words as patterns. This one rule is behind most broken shell scripts. With `mv` you lose a morning. With `rm -rf $folder/` you can lose a server. The free tool `shellcheck` finds these places before they find you.
