# Two hands, one page

Two people changed `postage.py` in the same week. Now you merge the branch `fast-letters` into `main`, and git stops: it cannot decide for you. `task.py` is that file, exactly as git left it.

- On `main` (above the first `|||||||`), Isolde Fenn asked "how many hundreds?". Until now a heavy letter cost 15 pence more, however heavy it was. Now every 100 grams that **begin** after the first 100 cost 15 pence. She also added the list `dear`.
- On `fast-letters` (below `=======`), Joss Merrin added letters that travel at night and cost double. Nothing ever used `town` for the price, so he took it away from `price` and put `fast=False` there.
- Between `|||||||` and `=======` you see the page before both changes. Git shows it because of the setting `merge.conflictStyle = zdiff3`.

Finish the merge. Both people keep all of their work: a fast letter of 250 grams costs (20 + 2 x 15) x 2 = 100 pence. No line with `<<<<<<<`, `|||||||`, `=======` or `>>>>>>>` stays in the file. Then read the **whole** file once more, also the parts git was happy with.

## Why it matters at work
Taking one side with a click is how finished work disappears from a product, and nobody notices for weeks. And a merge without conflicts is only a merge of lines. Git does not know that one side changed a function that the other side calls. That is why the tests run again after every merge, and why merge queues exist.
