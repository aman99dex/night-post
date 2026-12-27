#include "count_new.h"
#include "task.cpp"
#include <cstdint>
#include <fstream>
#include <iostream>
#include <iterator>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

int alive = 0;
struct Order {
    std::uint64_t id;
    std::uint32_t quantity;
    char side;
    Order(std::uint64_t i, std::uint32_t q, char s) : id(i), quantity(q), side(s) {
        if (q == 0) throw std::runtime_error("an order for nothing");
        ++alive;
    }
    ~Order() { --alive; }
    Order(const Order&) = delete;
    Order& operator=(const Order&) = delete;
};
struct alignas(64) Wide { std::uint64_t number; };
// The pool starts right after one letter, if its own alignment allows that.
template <class T, std::size_t N>
struct alignas(64) Shifted {
    char letter = 0;
    Pool<T, N> pool;
};

int main() {
    std::ifstream file("task.cpp");
    const std::string code{std::istreambuf_iterator<char>(file), {}};
    for (const char* word : {"malloc(", "calloc(", "realloc(", "aligned_alloc("}) need(code.find(word) == std::string::npos, "malloc and its relatives go to the same store as new. The check cannot count them, so please do not use them. The room for all N things can be a member of the pool.");

    // no memory after the start
    static Pool<Order, 1000> pool;
    std::vector<Order*> held;
    held.reserve(1000);
    std::mt19937 dice(5);
    const long before = requests;
    std::uint64_t next = 1;
    bool full = false, good = true, came = true;
    for (int step = 0; step < 50'000; ++step) {
        if (held.size() < 1000 && dice() % 100 < 52) {
            Order* o = pool.make(next, static_cast<std::uint32_t>(next % 7 + 1), next % 2 ? 'B' : 'S');
            if (!o) { came = false; break; }
            held.push_back(o);
            ++next;
        } else if (!held.empty()) {
            const std::size_t i = dice() % held.size();
            Order* o = held[i];
            good = good && o->quantity == o->id % 7 + 1 && o->side == (o->id % 2 ? 'B' : 'S');
            held[i] = held.back();
            held.pop_back();
            pool.give_back(o);
        }
        if (held.size() == 1000 && !full) {
            full = true;
            if (pool.make(next, 1u, 'B') != nullptr) need(false, "Point 1: all 1,000 places are taken, but make gave out one more. It should return nullptr.");
        }
    }
    const long asked = requests - before;
    need(asked == 0, "While the exchange was open, the pool asked for memory " + std::to_string(asked) + " times. After it is built, the number should be 0. Where could the room for all N things come from before that?");
    need(came, "Point 1: " + std::to_string(held.size()) + " of 1,000 places are taken, but make returned nullptr.");
    need(good, "An order changed while somebody still held it. Two things share a place, or the pool wrote its own notes into a place that is taken.");
    need(full, "The check never filled the pool. This should not happen.");
    need(alive == static_cast<int>(held.size()), "Point 2: " + std::to_string(held.size()) + " orders are held, but " + std::to_string(alive) + " are alive. Building runs the constructor once, giving back runs the destructor once.");
    need(pool.used() == held.size(), "used() should be " + std::to_string(held.size()) + ", but it is " + std::to_string(pool.used()) + ".");
    for (Order* o : held) pool.give_back(o);
    need(alive == 0 && pool.used() == 0, "Point 2: everything was given back, but " + std::to_string(alive) + " orders are still alive and used() is " + std::to_string(pool.used()) + ".");

    // last out, first in
    {
        static Pool<Order, 4> four;
        Order* place[4];
        for (std::uint64_t i = 0; i < 4; ++i) place[i] = four.make(i, 1u, 'B');
        for (int i : {1, 3, 0}) four.give_back(place[i]);
        for (int i : {0, 3, 1}) {
            Order* got = four.make(9u, 1u, 'S');
            need(got == place[i], "Point 3: the places 1, 3 and 0 were given back, in this order. The last one should be used again first: 0, then 3, then 1. Here place " + std::to_string(i) + " was expected, and another one came.");
        }
        need(four.make(9u, 1u, 'S') == nullptr, "Point 1: four places were taken again, but a fifth one was given out.");
        for (Order* o : place) four.give_back(o);
    }

    // alignment
    {
        static Shifted<Wide, 3> shifted;
        for (std::uint64_t i = 0; i < 3; ++i) {
            Wide* w = shifted.pool.make(i);
            const auto over = reinterpret_cast<std::uintptr_t>(w) % 64;
            need(over == 0, "Point 4: a type that wants 64 was placed at an address that is " + std::to_string(over) + " past a multiple of 64.");
        }
    }

    // a constructor that throws
    {
        static Pool<Order, 2> two;
        for (int i = 0; i < 5; ++i) {
            bool thrown = false;
            try {
                need(two.make(1u, 0u, 'B') != nullptr, "Point 5: in a pool with 2 places, " + std::to_string(i) + " constructors threw an exception, and now make says that the pool is full. A place was lost each time.");
            } catch (const std::runtime_error&) {
                thrown = true;
            }
            need(thrown, "Point 5: the constructor of the order threw, but the exception did not come out of make.");
        }
        need(two.used() == 0, "Point 5: no order was built, but used() is " + std::to_string(two.used()) + ".");
        Order* a = two.make(1u, 1u, 'B');
        Order* b = two.make(2u, 1u, 'B');
        need(a && b && a != b && two.make(3u, 1u, 'B') == nullptr, "Point 5: after constructors that threw, the pool should still have exactly 2 places. Some were lost, or one was given out twice.");
        two.give_back(b);
        two.give_back(a);
    }
    std::cout << "50,000 steps through a pool, and nobody walked to the store." << std::endl;
}
