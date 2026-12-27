#include "task.cpp"
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <new>
#include <stdexcept>
#include <string>
#include <type_traits>
#include <utility>

long blocks = 0; // pieces of memory in use
long taken = 0;  // pieces of memory ever asked for
[[gnu::noinline]] void* operator new(std::size_t size) {
    void* p = std::malloc(size ? size : 1);
    if (!p) throw std::bad_alloc();
    ++blocks;
    ++taken;
    return p;
}
[[gnu::noinline]] void operator delete(void* p) noexcept {
    if (p) --blocks;
    std::free(p);
}
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }

void need(bool ok, const char* say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
void need(bool ok, const char* before, long number, const char* after) {
    if (ok) return;
    std::cout << before << number << after << std::endl;
    std::_Exit(1);
}

// An egg counts everything. Moving is safe. A moved egg has the number -1.
struct Egg {
    int number;
    static inline long alive = 0, made = 0, copies = 0;
    Egg() : Egg(0) {}
    explicit Egg(int n) : number(n) { ++alive, ++made; }
    Egg(const Egg& o) : number(o.number) { ++alive, ++made, ++copies; }
    Egg(Egg&& o) noexcept : number(std::exchange(o.number, -1)) { ++alive, ++made; }
    Egg& operator=(const Egg& o) { number = o.number; ++copies; return *this; }
    Egg& operator=(Egg&& o) noexcept { number = std::exchange(o.number, -1); return *this; }
    ~Egg() { --alive; }
};

// A glass can break: every copy and every move may throw. After `luck` good ones the next breaks.
struct Glass {
    int number;
    static inline long alive = 0;
    static inline int luck = 1'000'000;
    static void risk() {
        if (luck-- <= 0) throw std::runtime_error("a glass broke");
    }
    Glass() : number(0) { ++alive; }
    explicit Glass(int n) : number(n) { ++alive; }
    Glass(const Glass& o) : number(o.number) { risk(); ++alive; }
    Glass(Glass&& o) : number(o.number) { risk(); o.number = -1; ++alive; }
    Glass& operator=(const Glass& o) { risk(); number = o.number; return *this; }
    Glass& operator=(Glass&& o) { risk(); number = std::exchange(o.number, -1); return *this; }
    ~Glass() { --alive; }
};

template <class T>
bool holds(const Shelf<T>& shelf, int count) {
    if (shelf.size() != static_cast<std::size_t>(count)) return false;
    for (int i = 0; i < count; ++i) if (shelf[i].number != i + 1) return false;
    return true;
}
template <class T>
void fill(Shelf<T>& shelf, int count) {
    for (int i = 1; i <= count; ++i) {
        const T thing(i);
        shelf.push_back(thing);
    }
}

// Comments do not count.
bool borrows_a_vector() {
    std::ifstream file("task.cpp");
    for (std::string line; std::getline(file, line);) if (line.substr(0, line.find("//")).find("vector") != std::string::npos) return true;
    return false;
}

int main() {
    need(!borrows_a_vector(), "There is a std::vector in task.cpp. Build the shelf without it, that is the whole point tonight.");
    std::cout << "" << std::flush; // the output has its own memory: get that before counting
    const long before = blocks;
    // 1 and 2
    {
        Shelf<Egg> shelf;
        need(Egg::made == 0, "Step 1: an empty shelf already built ", Egg::made, " eggs. new T[n] builds objects. Get only the memory.");
        need(shelf.size() == 0, "Step 1: a new shelf should have the size 0.");
        fill(shelf, 3);
        need(holds(shelf, 3), "Step 1: after three push_back the shelf should hold the eggs 1, 2 and 3.");
        need(Egg::copies == 3, "Step 1: three eggs were added, and that made ", Egg::copies, " copies instead of 3.");
        need(Egg::alive == 3, "Step 1: the shelf holds 3 eggs, but ", Egg::alive, " eggs are alive.");
    }
    need(Egg::alive == 0, "Step 2: the shelf is gone, but this many eggs are still counted: ", Egg::alive, ". Destroy every thing exactly once.");
    need(blocks == before, "Step 2: the shelf is gone, but this many pieces of memory were not given back: ", blocks - before, ".");

    // 3
    {
        Shelf<Egg> shelf;
        Egg::copies = 0;
        Egg egg(1);
        shelf.push_back(std::move(egg));
        need(holds(shelf, 1), "Step 3: push_back(std::move(egg)) should put the egg on the shelf.");
        need(Egg::copies == 0, "Step 3: push_back(std::move(egg)) made a copy. Add a second push_back that takes T&&.");
        for (int i = 2; i <= 1000; ++i) shelf.push_back(Egg(i));
        need(holds(shelf, 1000), "Step 3: after 1,000 eggs the shelf does not hold the eggs 1 to 1,000 in order.");
        need(Egg::copies == 0, "Step 3: while the shelf grew to 1,000 eggs it made this many copies: ", Egg::copies, ". Eggs move without risk, so move them.");
        need(Egg::alive == 1001, "Step 3: 1,000 eggs on the shelf and one outside, but this many are alive: ", Egg::alive, ".");
    }
    {
        Shelf<Egg> shelf;
        long start = taken;
        for (int i = 1; i <= 1000; ++i) shelf.push_back(Egg(i));
        need(taken - start <= 12, "Step 3: the shelf asked for memory ", taken - start, " times for 1,000 eggs. Double the room each time, then about 10 are enough.");
        need(shelf.capacity() >= shelf.size(), "Step 3: capacity() is smaller than size().");
    }
    need(Egg::alive == 0 && blocks == before, "Step 3: a shelf that has grown left eggs or memory behind.");

    // 4
    static_assert(std::is_copy_constructible_v<Shelf<Egg>> && std::is_copy_assignable_v<Shelf<Egg>>, "a Shelf can be copied");
    {
        Shelf<Egg> a;
        fill(a, 5);
        Shelf<Egg> b(a);
        need(&b[0] != &a[0], "Step 4: after Shelf b(a), both shelves use the same memory. The copy needs its own.");
        need(holds(b, 5) && holds(a, 5), "Step 4: after Shelf b(a), both shelves should hold the eggs 1 to 5.");
        b[0].number = 77;
        need(a[0].number == 1, "Step 4: a change in the copy also changed the original.");
        Shelf<Egg> c;
        fill(c, 2);
        c = a;
        need(holds(c, 5) && holds(a, 5) && &c[0] != &a[0], "Step 4: after c = a, both shelves should hold the eggs 1 to 5, each in its own memory.");
        const Shelf<Egg>& same = c;
        c = same;
        need(holds(c, 5), "Step 4: c = c should change nothing.");
        Shelf<Egg> none;
        Shelf<Egg> also(none);
        fill(also, 6);
        need(holds(also, 6), "Step 4: the copy of an empty shelf should be able to grow.");

        const Egg* place = &a[0];
        Egg::copies = 0;
        long asked = taken;
        Shelf<Egg> d(std::move(a));
        need(holds(d, 5) && &d[0] == place && taken == asked && Egg::copies == 0, "Step 4: Shelf d(std::move(a)) should take the memory of a, without a copy and without new memory.");
        need(a.size() == 0, "Step 4: a shelf that was moved away should be empty.");
        fill(a, 6);
        need(holds(a, 6), "Step 4: a shelf that was moved away should still accept new things.");
        Egg::copies = 0;
        a = std::move(d);
        need(holds(a, 5) && Egg::copies == 0, "Step 4: a = std::move(d) should give a the eggs of d without copying one.");
        need(std::is_nothrow_move_constructible_v<Shelf<Egg>>, "Step 4: the move constructor of Shelf should be noexcept. It only takes a pointer and two numbers.");
    }
    need(Egg::alive == 0, "Step 4: after copying and moving shelves, this many eggs are left over: ", Egg::alive, ".");
    need(blocks == before, "Step 4: after copying and moving shelves, this many pieces of memory are left over: ", blocks - before, ".");

    // 5
    for (int luck = 0; luck < 12; ++luck) {
        Shelf<Glass> shelf;
        int count = 1;
        shelf.push_back(Glass(1));
        while (shelf.size() < shelf.capacity() || count < 4) shelf.push_back(Glass(++count));
        const Glass next(count + 1);
        const long alive = Glass::alive, memory = blocks;
        const Glass* place = &shelf[0];
        bool broke = false;
        Glass::luck = luck;
        try {
            shelf.push_back(next);
        } catch (const std::runtime_error&) {
            broke = true;
        }
        Glass::luck = 1'000'000;
        if (!broke) {
            need(holds(shelf, count + 1), "Step 5: when nothing breaks, the new glass should be on the shelf.");
            continue;
        }
        need(shelf.size() == static_cast<std::size_t>(count), "Step 5: a glass broke during push_back, but size() changed.");
        need(holds(shelf, count), "Step 5: a glass broke while the shelf was growing, and the old glasses are damaged. A move that may throw destroys the old thing. Look at std::move_if_noexcept.");
        need(&shelf[0] == place, "Step 5: a glass broke during push_back, but the shelf switched to other memory.");
        need(Glass::alive == alive, "Step 5: a glass broke during push_back. Glasses too many or too few after that: ", Glass::alive - alive, ". Destroy those that were already built in the new place.");
        // An exception may keep a small piece of memory for itself, and it is gone by now.
        need(blocks == memory, "Step 5: a glass broke during push_back, and this many pieces of memory were lost: ", blocks - memory, ".");
    }
    for (int luck = 0; luck < 5; ++luck) {
        Shelf<Glass> shelf;
        fill(shelf, 5);
        const long alive = Glass::alive, memory = blocks;
        Glass::luck = luck;
        try {
            Shelf<Glass> copy(shelf);
            need(false, "Step 5: a glass broke while a shelf was copied, but the exception did not come out.");
        } catch (const std::runtime_error&) {
        }
        Glass::luck = 1'000'000;
        need(Glass::alive == alive && blocks == memory, "Step 5: a glass broke while a shelf was copied, and the glasses or the memory of the half copy were lost. The destructor does not run for an object whose constructor never finished.");
        Shelf<Glass> other;
        fill(other, 2);
        Glass::luck = luck;
        try {
            other = shelf;
        } catch (const std::runtime_error&) {
        }
        Glass::luck = 1'000'000;
        need(holds(other, 2), "Step 5: a glass broke during other = shelf, and other lost its old glasses. Make the whole copy first, then swap.");
    }

    // 6
    {
        Shelf<Egg> shelf;
        shelf.push_back(Egg(1));
        while (shelf.size() < shelf.capacity()) shelf.push_back(Egg(2));
        shelf.push_back(shelf[0]);
        need(shelf[shelf.size() - 1].number == 1 && shelf[0].number == 1, "Step 6: shelf.push_back(shelf[0]) on a full shelf added a wrong egg. The thing was moved or destroyed before it was copied.");
    }
    need(Egg::alive == 0 && Glass::alive == 0 && blocks == before, "At the end some things or some memory were left over.");
}
