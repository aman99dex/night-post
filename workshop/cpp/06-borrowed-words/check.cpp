#include "task.cpp"
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <new>

// Counts new memory. Memory that is given back is filled with '#' and never used again.
int news = 0;
constexpr std::size_t kHead = alignof(std::max_align_t);
[[gnu::noinline]] void* operator new(std::size_t size) {
    ++news;
    char* p = static_cast<char*>(std::malloc(size + kHead));
    if (!p) throw std::bad_alloc();
    std::memcpy(p, &size, sizeof size);
    return p + kHead;
}
[[gnu::noinline]] void operator delete(void* p) noexcept {
    if (!p) return;
    std::size_t size;
    std::memcpy(&size, static_cast<char*>(p) - kHead, sizeof size);
    std::memset(p, '#', size);
}
void operator delete(void* p, std::size_t) noexcept { operator delete(p); }

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string quoted(std::string_view text) { return '"' + std::string(text) + '"'; }

int main() {
    const auto big = loud("the upper mill behind the long hill");
    need(big == "THE UPPER MILL BEHIND THE LONG HILL", "loud(\"the upper mill behind the long hill\") gives " + quoted(big) + ". Signs like # mean: this window looks at memory that was already given back.");
    const auto other = loud("a quiet farm at the end of the road");
    need(other == "A QUIET FARM AT THE END OF THE ROAD", "The second call of loud gives " + quoted(other) + ".");
    need(big == "THE UPPER MILL BEHIND THE LONG HILL", "loud was called a second time, and the first result changed to " + quoted(big) + ". Both results use the same memory.");

    {
        TownList list;
        std::string line = "The Old Lighthouse On The Rocks"; // one line of memory, used again and again
        list.add(line);
        line.replace(0, line.size(), "A Farm Near The Second Bridge");
        list.add(line);
        need(list.size() == 2, "Two towns were added, but size() is " + std::to_string(list.size()) + ".");
        need(list.at(0) == "The Old Lighthouse On The Rocks", "The caller wrote its next town into the same line, and now the first town in the list is " + quoted(list.at(0)) + ". The list should keep its own text.");
        for (int i = 0; i < 100; ++i) list.add("a small house with the number " + std::to_string(i));
        need(list.at(1) == "A Farm Near The Second Bridge" && list.at(101) == "a small house with the number 99", "After 100 more towns the list gives wrong names, for example " + quoted(list.at(101)) + ".");
    }

    auto takes = []<class View>(View view) { return requires { trim(view); }; };
    need(takes(std::string_view()), "trim does not accept a std::string_view. With a `const std::string&`, everybody who has only a view or a text in quotes must build a new string first.");
    const std::string text = "    the seven sisters guest house, second floor   ";
    news = 0;
    const auto name = trim(text);
    const int made = news;
    need(std::string_view(name) == "the seven sisters guest house, second floor", "trim gives " + quoted(name) + ".");
    need(made == 0, "trim is right, but it made " + std::to_string(made) + " new text. It only has to point into the old one.");
    need(std::string_view(name).data() == text.data() + 4, "trim should give a window into the text of the caller.");
    need(std::string_view(trim(text)).size() == 43 && trim("").empty() && trim("     ").empty() && trim("a") == "a", "trim should also work for an empty text, for only spaces and for a single letter.");
}
