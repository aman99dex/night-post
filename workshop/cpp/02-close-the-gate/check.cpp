#include "task.cpp"
#include <cstdlib>
#include <fstream>
#include <iostream>
#include <string>
#include <type_traits>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

// Is the guard used inside let_in? Comments do not count.
bool let_in_uses_the_guard() {
    std::ifstream file("task.cpp");
    std::string code;
    for (std::string line; std::getline(file, line);) code += line.substr(0, line.find("//")) + '\n';
    auto at = code.find("let_in(");
    return at != std::string::npos && code.find("OpenGate", at) != std::string::npos;
}

int main() {
    {
        Gate gate;
        int crates = let_in(gate, Cart{4, 100}, 500);
        need(crates == 4, "A cart with 4 crates came in, but let_in returned " + std::to_string(crates) + ".");
        need(gate.opened == 1, "One cart came, but the gate was opened " + std::to_string(gate.opened) + " times.");
        need(gate.bumps == 0, "The cart drove into a closed gate. Your guard was gone before the cart came. Does it have a name?");
        need(!gate.is_open(), "A normal cart left the gate open.");
        need(gate.closed == 1, "One cart came, but the gate was closed " + std::to_string(gate.closed) + " times.");
    }
    {
        Gate gate;
        need(let_in(gate, Cart{0, 100}, 500) == 0, "An empty cart should give 0 crates.");
        need(!gate.is_open(), "An empty cart left the gate open. The early return skips gate.close().");
    }
    {
        Gate gate;
        bool thrown = false;
        try {
            let_in(gate, Cart{4, 900}, 500);
        } catch (const TooHeavy&) {
            thrown = true;
        }
        need(thrown, "A cart that is too heavy should still end in a TooHeavy exception for the caller.");
        need(!gate.is_open(), "A cart that is too heavy left the gate open. The exception skips gate.close().");
    }
    {
        Gate gate;
        {
            OpenGate guard(gate);
            need(gate.is_open(), "An OpenGate was made, but the gate is not open. The constructor should open it.");
        }
        need(!gate.is_open(), "The OpenGate is gone, but the gate is still open. The destructor should close it.");
    }
    need(let_in_uses_the_guard(), "The gate is closed after every way out today, but by hand. Tomorrow somebody adds a new return. Let an OpenGate do it inside let_in.");
    need(!std::is_copy_constructible_v<OpenGate>,
         "OpenGate can be copied. Then two guards believe the gate is theirs, and it closes while one of them still needs it. Forbid the copy.");
}
