# Who is behind the door?

At each desk of the exchange sits one strategy, and it sits there the whole night. But for every single price the clerk walks to a list on the wall, looks up which room the strategy is in, and knocks. It is always the same room.

This is a `virtual` call: the program finds the function through a table while it runs. That is right when the type is not known before. Here it is known when the program is built, and then the compiler can put the decision straight into the loop.

Change `task.cpp`. The behaviour stays the same.

1. `Tight` and `Climber` have no virtual functions and no base class. An object with a virtual function carries a hidden pointer to the table, 8 bytes.
2. `Desk<S>` holds its strategy directly, as a member of type `S`. No pointer and no `new`. Then `Desk` works with every type that can decide, without a common base class.
3. The concept `Decides<S>` says what a strategy must be able to do: for a strategy `s` and a `const Quote& q`, the call `s.decide(q)` is allowed and gives exactly an `Act`. `Desk` accepts nothing else.
4. `on_trade` is optional. When the strategy has `on_trade(int)`, the desk calls it. When not, nothing happens. Today the empty function in the base class does this.

## Why it matters at work
In a hot loop the jump of a virtual call is cheap when the processor guesses it. The real price is that the compiler cannot look through it: no inlining, and everything after it is unknown. Trading code picks the types at compile time with templates. Before C++20, people did this with CRTP, a base class that gets the derived class as a parameter: `struct Tight : Strategy<Tight>`. You will still read it everywhere. Concepts do the same job with better messages. `virtual` stays the right tool for things that are chosen while the program runs, and for things that happen rarely.
