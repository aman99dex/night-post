#include "task.cpp"
#include <csignal>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <new>

// Memory that is given back is filled with nonsense and never used again.
// So an old pointer reads nonsense here, always, and not only on a bad day.
std::size_t total = 0;
constexpr std::size_t kHead = alignof(std::max_align_t);
[[gnu::noinline]] void* operator new(std::size_t size) {
    total += size;
    char* p = total < 200'000'000 ? static_cast<char*>(std::malloc(size + kHead)) : nullptr;
    if (!p) {
        std::puts("The shelf grows and grows. The loop also visits the spares that it has just added.");
        std::fflush(stdout);
        std::_Exit(1);
    }
    std::memcpy(p, &size, sizeof size);
    return p + kHead;
}
[[gnu::noinline]] void operator delete(void* p) noexcept {
    if (!p) return;
    std::size_t size;
    std::memcpy(&size, static_cast<char*>(p) - kHead, sizeof size);
    std::memset(p, 0xDD, size);
}
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }

const char* now = "";
void crashed(int) {
    std::printf("%s crashed: it used a pointer or an iterator to something that was already erased or moved.\n", now);
    std::fflush(stdout);
    std::_Exit(1);
}

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string show(const std::vector<Crate>& shelf) {
    std::string s;
    for (std::size_t i = 0; i < shelf.size() && i < 12; ++i) s += (i ? ", " : "") + std::to_string(shelf[i].weight);
    return "[" + s + (shelf.size() > 12 ? ", ...]" : "]");
}
bool same(const std::vector<Crate>& shelf, std::initializer_list<int> weights) {
    if (shelf.size() != weights.size()) return false;
    std::size_t i = 0;
    for (int w : weights) if (shelf[i++].weight != w) return false;
    return true;
}

int main() {
    std::signal(SIGSEGV, crashed);

    now = "remove_empty";
    std::vector<Crate> shelf{{1, 5}, {2, 0}, {3, 0}, {4, 7}, {5, 0}, {6, 0}, {7, 0}, {8, 9}};
    remove_empty(shelf);
    need(same(shelf, {5, 7, 9}), "remove_empty on the weights [5, 0, 0, 7, 0, 0, 0, 9] left " + show(shelf) + ", but it should leave [5, 7, 9].");
    std::vector<Crate> empties{{1, 0}, {2, 0}, {3, 0}}, none;
    remove_empty(empties);
    remove_empty(none);
    need(empties.empty() && none.empty(), "remove_empty should leave nothing when all crates are empty.");
    remove_empty(shelf);
    need(same(shelf, {5, 7, 9}), "remove_empty should change nothing when there is no empty crate, but it left " + show(shelf) + ".");

    now = "add_spares";
    std::vector<Crate> goods{{1, 50}, {2, 10}, {3, 60}, {4, 70}};
    goods.shrink_to_fit(); // no free place: the first push_back moves everything
    add_spares(goods, 40);
    need(same(goods, {50, 10, 60, 70, 50, 60, 70}), "add_spares on the weights [50, 10, 60, 70] with limit 40 gave " + show(goods) + ", but it should give [50, 10, 60, 70, 50, 60, 70].\nWhen the vector grows, all its crates move to a new place.");
    std::vector<Crate> nothing;
    add_spares(nothing, 40);
    need(nothing.empty(), "add_spares on an empty shelf should add nothing.");

    now = "close_quiet_roads";
    std::map<std::string, int> roads{{"Ash Lane", 4}, {"Bell Road", 0}, {"Church Way", 0}, {"Dove Lane", 0}, {"Elm Street", 8}};
    close_quiet_roads(roads);
    std::string left;
    for (const auto& [road, letters] : roads) left += (left.empty() ? "" : ", ") + road;
    need(left == "Ash Lane, Elm Street", "close_quiet_roads should leave Ash Lane and Elm Street, but it left: " + left + ".");
}
