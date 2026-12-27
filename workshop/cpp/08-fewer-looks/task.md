# Do not read the whole plan

A traveller asks for the next coach. The clerk starts at the top of a plan with 10,000 lines and reads every one. The answer is right. The coach is gone.

The functions in `task.cpp` look at too much, and one of them is wrong. The check counts every look. Replace the loops with the right parts of the library.

- `next_departure`: the plan is sorted, so about 14 comparisons are enough for 10,000 lines.
- `latest`: only the few latest ones are wanted. Do not sort all the others.
- `towns_once`: gives wrong results today.
- `first_heavy`: stop weighing when there are enough letters.

Some tools to know, all in `<algorithm>` or `<ranges>`:

| Tool | Job |
|---|---|
| `std::ranges::lower_bound(row, x)` | first item that is not less than `x`, in a sorted row, by halving |
| `std::ranges::partial_sort(row, middle, order)` | only the part before `middle` gets sorted |
| `std::ranges::unique(row)` | pushes repeats that are **neighbours** to the end and returns that useless end part |
| `row \| std::views::filter(f) \| std::views::take(n)` | a lazy pipeline, like a generator in Python |

## Why it matters at work
In a review, a named algorithm says what a loop only shows. It has also been tested by the whole world. Three facts come up in interviews again and again: a binary search needs sorted data, the top 10 of a million do not need a full sort, and `unique` without `sort` and `erase` does almost nothing.
