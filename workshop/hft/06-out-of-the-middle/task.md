# He left from the middle of the row

At one price, the orders stand in a row. The first who came is served first. But most of them never trade. They get impatient and leave, and most leave from the middle of the row.

`Row` in `task.cpp` finds the one who leaves by walking from the front. With 20,000 orders at one price, that is 10,000 steps for a single cancel, on average.

The program already has the order in its hand. It does not need to search. It only needs to tell the two neighbours that they stand next to each other now.

Change `Order` and `Row` so that `remove` needs at most **8 steps**, wherever the order stands.

- `push_back(order)`: the order joins at the end. An order that left before may join again.
- `remove(order)`: the order leaves, from the front, the middle or the end. The others keep their order.
- `front()`: the one who came first, or `nullptr`.
- The row gets no memory of its own. It only uses fields inside of the orders, so `new` is never called.

`Link` is a pointer to an order that counts each time somebody follows it. Use it for every link. Going from the front along `next` must visit everybody, as before.

## Why it matters at work
On most exchanges, far more orders are cancelled than traded, so cancel is the call that must be cheap. A list whose links live inside of the elements is called an intrusive list. The Linux kernel is full of them, and so are matching engines. `std::list` can also remove in constant time when you kept the iterator, but it asks for memory for every element, and that memory lies anywhere.
