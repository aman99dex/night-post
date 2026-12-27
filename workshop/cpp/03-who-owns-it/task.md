# Two offices that keep each other alive

A head office and its branch were closed ten years ago. The lamps still burn. The head stays open because the branch needs it, and the branch stays open because the head needs it.

Change `task.cpp` until nothing is left behind.

1. The lamp belongs to one office only. Hold it in a `std::unique_ptr<Lamp>`, so it goes out together with its office.
2. A head keeps its branches alive. A branch knows its head, but must **not** keep it alive. When the head is gone, `head_name` answers `"nobody"`.

The three kinds of smart pointers, all in `<memory>`:

| Type | Meaning | How to make one |
|---|---|---|
| `std::unique_ptr<T>` | one owner. The object dies with it | `std::make_unique<T>(...)` |
| `std::shared_ptr<T>` | many owners. The object dies with the last one | `std::make_shared<T>(...)` |
| `std::weak_ptr<T>` | knows the object, owns nothing | assign a `shared_ptr` to it |

New if you come from Python: Python counts references too, but it also has a garbage collector that finds circles. C++ has none. A circle of `shared_ptr` is never cleaned up.

## Why it matters at work
A circle of `shared_ptr` is a leak that no crash tells you about. The memory of the service grows for days until the machine kills it. A simple question prevents it: who owns this? Most things have one owner, and there `unique_ptr` is the right and cheaper answer. Parents own children, and children only look back.
