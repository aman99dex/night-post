Why does `remove` walk at all? It has the order, and the order knows who comes after it. What does it not know?
---
Give `Order` a second `Link`. Now removing is only a talk between two neighbours. Draw four cases on paper: the order is at the front, in the middle, at the end, and it is the only one. In which cases does `first_` change, and in which `last_`?
---
In `remove`: `Order* before = order.prev;` and `Order* after = order.next;`. If there is somebody before, his `next` is `after`, otherwise `first_` is `after`. The same for the other side with `prev` and `last_`. In `push_back`, `order.prev` is the old `last_`.
