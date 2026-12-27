`(t.side == 'B').num()` is 1 for a buy and 0 for a sell. Which small calculation turns 1 into 1 and 0 into -1?
---
To choose between two values, calculate both and let one disappear: `b + (a - b) * yes.num()` is `a` for 1 and `b` for 0. `clamp` is this twice. For `level`, start with a loop that looks at all 64 stairs and adds up the answers. It asks nothing, but it compares 64 times. How can one answer be worth 32?
---
Keep `count`, the number of stairs that are certainly small enough. For `half` = 32, 16, 8, 4, 2, 1: when the stair at `count + half - 1` is at most `price`, then all `half` stairs up to there are, so add `half * yes.num()`. After these 6 rounds one stair is left to look at: the one at `count`.
