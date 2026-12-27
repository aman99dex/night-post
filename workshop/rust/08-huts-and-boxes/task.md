# Huts and boxes

Three small jobs from the store room. All of them ask the same question: who owns it, and who may change it?

**One owner, on the heap: `Box<T>`.** A parcel can hold another parcel. If the inner one sat directly inside the outer one, the compiler could not say how large a parcel is. A `Box` is an owned pointer, and a pointer always has the same size.

**Many owners: `Rc<T>`.** It counts its owners, like every object in Python does. When the last owner is gone, the value is freed. But Python also has a second helper that finds rings of objects holding each other. Rust has none. Two `Rc` that own each other stay in memory forever. A `Weak<T>` points at the value without owning it: `Rc::downgrade(&rc)` makes one, and `weak.upgrade()` gives `Some(rc)` while the value still exists.

**Changing something that is shared: `RefCell<T>`.** Shared things are read-only in Rust. A `RefCell` moves the borrow check to run time: `borrow()` to look, `borrow_mut()` to change. Looking and changing at the same moment is a panic.

Open `task.rs`:

- `Parcel` does not compile. `Wrapped` should hold the inner parcel in a `Box`.
- `Hut`: a hut keeps its children alive. A child knows its parent, but must not keep it alive. When the last outside owner drops the top hut, it must really go away. `path` gives `valley/ridge/mill`. A hut whose parent is gone starts its path with itself.
- `repeat_first` adds a copy of the first note at the end of the board. On an empty board it does nothing.

## Why it matters at work
Trees with a way back to the parent are everywhere: a page in a browser, folders, organisation charts, syntax trees. With a counted pointer in both directions, memory grows slowly until the service is restarted every night, and nobody remembers why. The same bug exists with `shared_ptr` in C++ and in Swift, and the cure has the same name there: weak. In Rust the usual rule is: own downwards, point upwards weakly.
