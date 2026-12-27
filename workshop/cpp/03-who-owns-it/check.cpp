#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <new>
#include <type_traits>

// Memory that is given back is never handed out again here. So a pointer to something dead shows it plainly.
void* operator new(std::size_t size) {
    if (void* p = std::malloc(size ? size : 1)) return p;
    throw std::bad_alloc();
}
void operator delete(void*) noexcept {}
void operator delete(void*, std::size_t) noexcept {}

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

int main() {
    {
        auto office = open_office("Mill End");
        need(office && office->name == "Mill End", "open_office(\"Mill End\") should give an office with that name.");
        need(office->lamp != nullptr && Lamp::alive == 1, "An open office should have exactly one lamp.");
        need(head_name(*office) == "nobody", "An office that was never joined should have \"nobody\" above it.");
    }
    need(Office::alive == 0, "One office was opened and dropped, but it is still in memory.");
    need(Lamp::alive == 0, "The office is gone, but its lamp still burns. Nobody deleted it.");
    need(std::is_same_v<decltype(Office::lamp), std::unique_ptr<Lamp>>, "The lamp should be held in a std::unique_ptr<Lamp>.");

    {
        auto head = open_office("Crow Hill");
        join(head, open_office("Low Bridge"));
        join(head, open_office("Mill End"));
        need(Office::alive == 3, "The head is still in use, so its two branches must stay. " + std::to_string(Office::alive) + " offices are left instead of 3.");
    }
    need(Office::alive == 0, "Nobody uses the offices any more, but " + std::to_string(Office::alive) + " are still in memory. They keep each other alive.");
    need(Lamp::alive == 0, "All offices are gone, but " + std::to_string(Lamp::alive) + " lamps still burn.");

    auto branch = open_office("Low Bridge");
    {
        auto head = open_office("Crow Hill");
        join(head, branch);
        std::string name = head_name(*branch);
        need(name == "Crow Hill", "The head of the branch should be \"Crow Hill\", but head_name says \"" + name + "\".");
    }
    need(Office::alive == 1, "The head was closed. Only the branch should be left, but " + std::to_string(Office::alive) + " offices are in memory.");
    need(head_name(*branch) == "nobody", "The head is closed and gone, but head_name does not say \"nobody\". It looked into memory that belongs to nobody. Your pointer cannot know that the office is gone.");
}
