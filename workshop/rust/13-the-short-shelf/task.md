# The short shelf

Next to the counter is a short shelf for parcels that people ask for all the time. When it is full, the parcel that nobody has touched for the longest time goes back to the cellar. The clerk keeps a list of who was touched when, and reads the whole list for every parcel. The queue now reaches the bridge.

This is an LRU cache: least recently used goes first. It is machine coding, so take 30 to 60 minutes.

Open `task.rs`. The code there is right, and far too slow. Keep the interface:

- `Shelf::new(room)`: at most `room` items, at least 1.
- `get(&key)`: the value, or `None`. The item is now the most recently used.
- `put(key, value)`: a known key gets the new value, becomes the most recently used, and `None` comes back. A new key goes on the shelf. If there was no room, the least recently used item leaves, and `put` gives it back.
- `len()`: how many items are there.

Every `get` and `put` must take the same small number of steps, with ten items or a million. Use safe Rust and only `std`.

The classic answer is a `HashMap` that finds the item, and a doubly linked list that keeps the order. A list of nodes with pointers in both directions is hard to write in safe Rust, because each node would have two owners. There is a simpler way: keep all nodes in one `Vec`, and let them point at each other with numbers.

## Why it matters at work
Every database, browser and operating system has a cache that must decide what to throw away, and "design an LRU cache" (LeetCode 146) is among the best known interview questions. In Python, `OrderedDict` and `functools.lru_cache` do it for you. In Rust you show that you can build a graph that the borrow checker accepts. Nodes in a `Vec` with index numbers is what many real Rust projects do. It also keeps the memory close together, which a processor likes much more than nodes spread over the heap.
