#pragma once
#include <cstddef>
#include <cstdint>
#include <unordered_map>

// A model of cores with their own caches. A line of 64 bytes can be read by many cores at the same time.
// To write, a core takes the line away from all others. Real processors do it like this (the MESI protocol).
// You do not need to change this file.
class Bus {
public:
    static inline unsigned core = 0; // which core works now
    static inline long moves = 0;    // how often a core had to ask another core for a line

    static void read(const void* place) {
        const std::uintptr_t at = line(place);
        unsigned& who = holders[at];
        if (who & me()) return;
        moves += who != 0; // the first time it comes from the big memory
        who |= me();
    }
    static void write(const void* place) {
        const std::uintptr_t at = line(place);
        unsigned& who = holders[at];
        if (who == me()) return;
        moves += who != 0;
        who = me();
    }
    static void clear() {
        holders.clear();
        moves = 0;
    }

private:
    static unsigned me() { return 1u << core; }
    static std::uintptr_t line(const void* place) { return reinterpret_cast<std::uintptr_t>(place) / 64; }
    static inline std::unordered_map<std::uintptr_t, unsigned> holders; // one bit for each core
};

// A T that tells the bus about every reading and writing. It has the same size as a T.
template <class T>
class Cell {
public:
    Cell(T value = T{}) : value_(value) {}
    Cell(const Cell&) = delete;
    operator T() const {
        Bus::read(this);
        return value_;
    }
    Cell& operator=(T value) {
        Bus::write(this);
        value_ = value;
        return *this;
    }
    Cell& operator=(const Cell& other) { return *this = static_cast<T>(other); }

private:
    T value_;
};
