# The tea money

Eleven clerks drink tea and somebody always pays for all. There is a tin with notes: "Ada, 10.00, tea, three of us." At the end of the month the notes say that one penny is missing. Nobody took it. A division did.

Time box: 75 minutes. Open `task.py`. All amounts are whole pennies. **Stage 1**:

- `Ledger()` starts empty.
- `add(payer, amount, among)`: the payer paid `amount` pennies, and the people in the list `among` share it evenly. The payer may be one of them or not.
- Pennies that cannot be split go one by one to the first people in `among`: 1000 among three people is 334, 333, 333.
- `add` returns the number of the bill: 1, 2, 3 and so on.
- `balance(name)` gives what this person gets back, in pennies. It is negative for somebody who still owes. A name that nobody has seen has the balance 0.

At every moment all balances together are 0. The check looks at that often.

Stages 2 to 4 open one by one, when the stage before passes.

## Why it matters at work
Money code is judged by what never happens: no float, no lost penny, no half-written bill. The same rules hold for invoices, taxes, refunds and wallet balances. The last stage shows a second thing: the obvious greedy answer is good, and you should be able to say when it is not the best one.

## What a reviewer looks for
- No float anywhere near an amount.
- The ways to split are small functions that all return shares, and one shared place checks and writes them. A fifth way is one more function.
- Everything is checked before anything is written.
- A payment is not a special case, if you look at it long enough.
- Balances can always be explained from the notes in the tin.
- You say what the exact answer for the fewest payments costs, and why there is a limit on the number of people.
