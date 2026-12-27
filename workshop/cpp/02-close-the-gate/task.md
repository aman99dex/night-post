# The gate that stayed open

Every morning the yard gate stands open and the goats are in the letters. The gatekeeper closes the gate after each cart. But when a cart is empty, or too heavy, he runs off to complain and forgets.

Do two things in `task.cpp`.

1. Finish the class `OpenGate`. Making one opens the gate. When the object goes away, the gate closes.
2. Use it in `let_in`, so that the gate is closed after **every** way out of the function: the normal end, the early `return` and the `throw`.

Nobody may copy an `OpenGate`. Two guards for one gate would close it twice.

New if you come from Python: this is `with`, turned around. In C++ an object that lives in a `{ }` block is destroyed at the closing `}`, always, also when an exception flies through. The function that runs then is the destructor.

```cpp
class Candle {
public:
    Candle() { /* runs when the object is made */ }
    ~Candle() { /* runs when the object goes away */ }
    Candle(const Candle&) = delete;            // nobody can copy a candle
    Candle& operator=(const Candle&) = delete; // and nobody can overwrite one
};
```

## Why it matters at work
This idea has an ugly name, RAII (resource acquisition is initialisation), and it is the most important habit in C++. `std::lock_guard`, `std::unique_ptr`, `std::fstream` and `std::vector` all work this way. A connection, a lock or a file that is closed by hand will one day not be closed, because somebody adds a new `return` in the middle.
