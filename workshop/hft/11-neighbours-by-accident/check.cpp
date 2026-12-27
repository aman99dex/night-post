#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <memory>
#include <string>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
template <class A, class B>
long apart(const A& a, const B& b) { // in lines
    return static_cast<long>(reinterpret_cast<std::uintptr_t>(&a) / 64) - static_cast<long>(reinterpret_cast<std::uintptr_t>(&b) / 64);
}

// Puts something right behind a door of 56 bytes. It only starts at a new line when its type asks for that,
// otherwise its first 8 bytes lie in one line and the rest in the next.
template <class T>
struct alignas(64) Hall {
    char door[56] = {};
    T room{};
};

constexpr std::uint64_t letters = 10'000, room = 64;

// The work of a ring, without the letters themselves.
void write_one(Desks& d) {
    Bus::core = 0;
    const std::uint64_t at = d.written;
    if (at - d.last_taken == room) d.last_taken = d.taken; // it looks full, so ask for news
    d.written = at + 1;
}
void read_one(Desks& d) {
    Bus::core = 1;
    const std::uint64_t at = d.taken;
    if (at == d.last_written) d.last_written = d.written; // it looks empty, so ask for news
    d.taken = at + 1;
}

int main() {
    need(sizeof(Cell<std::uint64_t>) == 8, "Do not change bus.h.");

    // 1: four workers
    auto hall = std::make_unique<Hall<Tally[4]>>();
    auto& tallies = hall->room;
    for (std::uint64_t i = 0; i < letters; ++i) {
        for (unsigned worker = 0; worker < 4; ++worker) {
            Bus::core = worker;
            tallies[worker].letters = tallies[worker].letters + 1;
            tallies[worker].bytes = tallies[worker].bytes + 26;
        }
    }
    need(Bus::moves == 0, "Point 1: four workers counted 10,000 letters each, in their own Tally. Lines moved between the cores " + std::to_string(Bus::moves) + " times, but nobody shares anything.\n" + (sizeof(Tally) < 64 ? "One Tally has " + std::to_string(sizeof(Tally)) + " bytes, so " + std::to_string(64 / sizeof(Tally)) + " of them fit into one line." : "One Tally is big enough now, but it may start in the middle of a line, and then its end lies in the line of the next one."));
    need(sizeof(Tally) <= 64, "Point 1: no line moves any more, but one Tally has " + std::to_string(sizeof(Tally)) + " bytes. Both numbers belong to one worker, so they may share a line. 64 bytes are enough.");
    need(tallies[3].letters == letters && tallies[0].bytes == letters * 26, "Tally should still count.");

    // 2: writer and reader
    Bus::clear();
    auto second = std::make_unique<Hall<Desks>>();
    Desks* desks = &second->room;
    for (int i = 0; i < 32; ++i) write_one(*desks);
    for (std::uint64_t i = 0; i < letters; ++i) {
        read_one(*desks);
        write_one(*desks);
    }
    const long moves = Bus::moves;
    std::string why = "No line may hold something that the writer writes and something that the reader writes.";
    if (apart(desks->written, desks->taken) == 0) why = "`written` and `taken` lie in the same line. One belongs to the writer, the other to the reader.";
    else if (apart(desks->written, desks->last_written) == 0) why = "`written` and `last_written` lie in the same line. Their names are alike, but the writer writes one and the reader the other.";
    else if (apart(desks->taken, desks->last_taken) == 0) why = "`taken` and `last_taken` lie in the same line. Their names are alike, but the reader writes one and the writer the other.";
    else if (apart(desks->last_written, desks->last_taken) == 0) why = "`last_written` and `last_taken` lie in the same line. One belongs to the reader, the other to the writer.";
    need(moves <= 1'500, "Point 2: 10,000 letters went from the writer to the reader, and lines moved " + std::to_string(moves) + " times. Fewer than 1,500 are enough.\n" + why);
    need(sizeof(Desks) <= 128, "Point 2: the lines rarely move now (" + std::to_string(moves) + " times), but Desks has " + std::to_string(sizeof(Desks)) + " bytes. 128 are enough: what only one side writes may share a line.");
    std::cout << "10,000 letters through the ring, and lines moved only " << moves << " times." << std::endl;
}
