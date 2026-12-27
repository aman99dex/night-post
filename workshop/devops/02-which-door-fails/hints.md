Run the parts one by one, and look at what comes out: first only `grep 50 night.log`, then with the `awk`, and so on. Are all those lines errors? `50` is also in sizes, times and page numbers.
---
`awk` cuts a line at spaces, so it can test a field: `awk '$9 ~ /^5/'`. Which number has the path, and which the status? Then two small facts about the rest: `uniq` counts only equal lines that stand **next to each other**, and `sort` without `-n` puts `9` above `31`.
---
One tool can do the test and the cutting. And when nothing matches, `awk` ends quietly, while `grep` ends with an error:

```bash
awk '$9 ~ /^5[0-9][0-9]$/ { sub(/\?.*/, "", $7); print $7 }' "$log"
```

After it: sort, count, sort by number downwards and then by name (`sort -k1,1nr -k2`), take three. `uniq -c` puts spaces in front of the number. A last `awk '{ print $1, $2 }'` removes them.
