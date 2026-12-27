First repair the reading. You need a variable that lives longer than one piece: the rest of the line that is not finished yet. Add the new text to it, split, and keep the **last** part, because nobody knows if it is complete.
---
`const lines = (rest + decoder.decode(piece, { stream: true })).split('\n'); rest = lines.pop() ?? '';`

After the last piece there is still something in `rest`. It is a line too.
---
Put this loop into the async generator between `source` and `quay`, and `yield` the text instead of calling `quay.write`. The generator only goes on when somebody wants the next part, so the backpressure comes for free. It is better to yield all lines of one piece together, joined into one text, than each line alone. An empty text needs no yield.
