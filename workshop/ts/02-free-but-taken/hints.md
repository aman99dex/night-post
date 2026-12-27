Copy the shape of `Weather`. Three lines, each begins with `|`. The type of `state` is not `string`, it is the text itself: `state: 'free'`.
---
In `board`, ask for `berth.state`, in an `if` or in a `switch`. In `entry`, look at `default`. It answers for everything that has no `case`, today and next year. What happens in the message of the compiler when you delete it?
---
Without `default`, a `switch` that has a `case` for every kind is complete, and the compiler knows it. When one is missing, some way ends without a `return`, and it complains (TS2366).

You will also meet the longer form at work: `default: { const forgotten: never = slip; throw new Error(...); }`. The type `never` means "nothing can be here", so the line compiles only when no kind is left over.
