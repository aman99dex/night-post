Which lines walk over many items? `position` does, and `remove` in the middle of a `Vec` moves everything behind it. You need an order in which one item can be taken out of the middle without touching the others.
---
A node knows its key, its value, the number of the next older node and the number of the next newer node. The map goes from key to node number. The shelf remembers the numbers of the oldest and the newest node. Draw three nodes on paper and take out the middle one: which numbers change?
---
Write two small helpers first: `unhook(at)` joins the two neighbours of a node, and `hook_newest(at)` puts it at the new end. Then `get` is: find the number, unhook, hook. When the shelf is full, use the place of the oldest node again: unhook it, `std::mem::replace` the node with the new one, change the map, hook. For "no neighbour" use `Option<usize>` or one special number.
