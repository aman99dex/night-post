# The later stages

## Stage 2: Come back later, and special customers
- `retry_after(who)` gives the seconds until `allow(who)` would say `True`, if nothing else comes in: 0 when it would say so now. It counts nothing.
- `set_rules(who, rules)` gives one customer their own rules instead of the general one. `rules` is a list of pairs `(limit, per)`, for example `[(5, 1), (100, 3600)]`: at most 5 in any second **and** at most 100 in any hour. All of them must hold. A letter that one rule refuses does not count for the others.
- `set_rules` is called before the first letter of that customer. `ValueError` for an empty list, a limit below 1, or a `per` of 0 or less.

## Stage 3: Everybody writes once
After the festival the limiter needs 4 GB. Most of it is names that will never come back.
- Letters that no rule needs any more are forgotten, and so are the names without letters. Own rules are kept.
- 30,000 different customers send one letter each, 500 of them in any ten seconds. The memory must stay small.
- `allow` stays quick with one customer who may send 40,000 letters, and also with 20,000 customers in the window at the same time.

## Stage 4: Eight counters
Eight threads call `allow` at the same moment, also for a name that nobody has seen before. Exactly `limit` letters get `True`, not one more and not one less.
