The compiler names the forgotten kind: `&State::Returned { .. }` not covered. Give it an arm of its own. Do not use `_`, or the next new state will be forgotten in silence.
---
`step` looks only at the event. A letter that is already delivered can be loaded again. The new state depends on two things, so match on both: `match (state, event)`.
---
Arms like `(State::OnTheRoad { cart, tries }, Event::NobodyHome) if tries < 2 => ...`, then one without the `if`. The last arm keeps everything else: `(state, _) => state`.
