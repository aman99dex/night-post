#include "task.cpp"
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>

// Counts requests to the normal memory. The addresses it gives can be divided by 16, but on purpose never by 32 or 64.
int requests = 0;
[[gnu::noinline]] void* operator new(std::size_t size) {
    ++requests;
    char* raw = static_cast<char*>(std::malloc(size + 128));
    if (!raw) throw std::bad_alloc();
    std::uintptr_t at = (reinterpret_cast<std::uintptr_t>(raw) + 63) / 64 * 64 + 16;
    char* place = raw + (at - reinterpret_cast<std::uintptr_t>(raw));
    std::memcpy(place - sizeof raw, &raw, sizeof raw);
    return place;
}
[[gnu::noinline]] void operator delete(void* p) noexcept {
    if (!p) return;
    char* raw;
    std::memcpy(&raw, static_cast<char*>(p) - sizeof raw, sizeof raw);
    std::free(raw);
}
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::size_t over(const void* p, std::size_t align) { return reinterpret_cast<std::uintptr_t>(p) % align; }
template <class Job>
bool refused(Job job) {
    try {
        job();
    } catch (const std::bad_alloc&) {
        return true;
    }
    return false;
}

struct alignas(64) Wide { char bytes[64]; };
struct Pair { long long a, b; };

std::vector<int> gone;          // the numbers of the destroyed guests, in order
std::vector<const void*> here;  // the guests that were really built
struct Guest {
    int number;
    std::string name;
    explicit Guest(int n) : number(n), name("a guest with a rather long name, number " + std::to_string(n)) {
        if (n < 0) throw std::runtime_error("this guest never came in");
        here.push_back(this);
    }
    ~Guest() {
        need(std::erase(here, this) == 1, "Point 3: a guest was destroyed who was never built, or who was destroyed before. When a constructor throws, that thing must not be in your list.");
        gone.push_back(number);
    }
    Guest(const Guest&) = delete;
    Guest& operator=(const Guest&) = delete;
};

int main() {
    // 1: alignment
    {
        Arena arena(4096);
        char* letter = arena.make<char>('x');
        double* number = arena.make<double>(2.5);
        need(over(number, alignof(double)) == 0, "Point 1: after one char, a double was placed at an address that is " + std::to_string(over(number, alignof(double))) + " past a multiple of 8. On some machines this crashes, on others it is slow.");
        short* two = arena.make<short>(static_cast<short>(7));
        Pair* pair = arena.make<Pair>(Pair{11, 12});
        need(over(two, alignof(short)) == 0 && over(pair, alignof(Pair)) == 0, "Point 1: a short or a pair of long long was placed at an address that does not fit its type.");
        need(*letter == 'x' && *number == 2.5 && *two == 7 && pair->a == 11 && pair->b == 12, "Point 1: one thing was written over another.");
        void* wide = arena.allocate(sizeof(Wide), alignof(Wide));
        need(over(wide, 64) == 0, "Point 1: a type that wants 64 was placed at an address that is " + std::to_string(over(wide, 64)) + " past a multiple of 64.\nThe crate itself starts at no such address, so look at the real address and not only at the number of used bytes.");
        void* page = arena.allocate(8, 256);
        need(over(page, 256) == 0, "Point 1: allocate(8, 256) gave an address that is not a multiple of 256.");
    }

    // 2: size
    {
        Arena arena(64);
        void* all = arena.allocate(64, 1);
        need(all != nullptr, "Point 2: 64 bytes should fit into an arena of 64 bytes.");
        need(refused([&] { arena.allocate(1, 1); }), "Point 2: the arena of 64 bytes is full, but it gave out one more byte. That byte belongs to somebody else. Throw std::bad_alloc.");
    }
    {
        Arena arena(64);
        arena.allocate(10, 1);
        need(refused([&] { arena.allocate(SIZE_MAX - 5, 1); }), "Point 2: allocate(SIZE_MAX - 5) was accepted by an arena of 64 bytes. The sum of used and size ran over the end of std::size_t and became small. Compare size with what is left.");
        need(refused([&] { arena.allocate(50, 64); }), "Point 2: 50 bytes at a multiple of 64 do not fit any more, but they were accepted. The empty bytes for the alignment count too.");
        need(!refused([&] { arena.allocate(54, 1); }), "Point 2: after a refused request, the 54 bytes that are left should still be free.");
    }

    // 3: destructors
    {
        Arena arena(4096);
        for (int i = 1; i <= 3; ++i) need(arena.make<Guest>(i)->number == i, "Point 3: make<Guest>(i) should build a guest with that number.");
        need(gone.empty(), "Point 3: a guest was destroyed too early.");
        arena.reset();
        need(!gone.empty(), "Point 3: reset() destroyed none of the 3 guests. Their names use normal memory, and that is lost now.");
        need(gone == std::vector<int>{3, 2, 1}, "Point 3: reset() should destroy the guests 3, 2, 1, each once and the last one first.");
        gone.clear();
        arena.reset();
        need(gone.empty(), "Point 3: a second reset() destroyed guests that were already gone.");

        arena.make<Guest>(4);
        bool thrown = false;
        try {
            arena.make<Guest>(-1);
        } catch (const std::runtime_error&) {
            thrown = true;
        }
        need(thrown, "Point 3: when a constructor throws, make should let the exception out.");
        arena.make<Guest>(5);
        gone.clear(); // from here on, only what the arena destroys
    }
    need(gone == std::vector<int>{5, 4}, gone.empty() ? "Point 3: the arena itself went away, but its guests were not destroyed."
        : "Point 3: at the end of the arena the guests 5 and 4 should be destroyed, in this order.");
    {
        Arena arena(256);
        void* first = arena.allocate(200, 8);
        arena.reset();
        need(!refused([&] { need(arena.allocate(200, 8) == first, "Point 3: after reset() the arena should start again at the same place."); }), "Point 3: after reset() the memory should be free again.");
    }

    // 4: few walks
    {
        requests = 0;
        Arena arena(100'000);
        for (int i = 0; i < 1000; ++i) arena.make<Pair>(Pair{i, i});
        int cost = requests; // the message below needs memory too
        need(cost <= 2, "Point 4: 1,000 small things in the arena cost " + std::to_string(cost) + " requests to the normal memory.");
        const int before = requests;
        struct Quiet { int n; ~Quiet() { gone.clear(); } };
        for (int i = 0; i < 1000; ++i) arena.make<Quiet>(i);
        cost = requests - before;
        need(cost <= 1, "Point 4: 1,000 things with a destructor cost " + std::to_string(cost) + " requests to the normal memory. Keep the list of destructors inside the arena.");
    }
    {
        Arena arena(1000 * sizeof(int) + 64);
        need(!refused([&] { for (int i = 0; i < 1000; ++i) arena.make<int>(i); }), "Point 4: 1,000 int need 4,000 bytes, but an arena with 4,064 bytes was too small. An int has no destructor to remember, so it needs no entry.");
    }
}
