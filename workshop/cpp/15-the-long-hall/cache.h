#pragma once
#include <cstddef>
#include <cstdint>
#include <list>
#include <unordered_map>

// A model of the small, fast memory next to the processor (the L1 cache).
// Memory comes in lines of 64 bytes. There is room for 512 lines, which is 32 KB.
// When it is full, the line that was not used for the longest time has to go.
// You do not need to change this file.
class Cache {
public:
    static constexpr std::size_t kLine = 64, kRoom = 512;

    static void touch(const void* place, std::size_t bytes) {
        auto at = reinterpret_cast<std::uintptr_t>(place);
        for (auto line = at / kLine; line <= (at + bytes - 1) / kLine; ++line) need_line(line);
    }
    static void clear() {
        order.clear();
        where.clear();
        loads = 0;
    }
    static inline long loads = 0; // how many lines had to be brought from the big, slow memory

private:
    static void need_line(std::uintptr_t line) {
        if (!order.empty() && order.front() == line) return;
        if (auto it = where.find(line); it != where.end()) {
            order.splice(order.begin(), order, it->second);
            return;
        }
        ++loads;
        order.push_front(line);
        where[line] = order.begin();
        if (order.size() > kRoom) {
            where.erase(order.back());
            order.pop_back();
        }
    }
    static inline std::list<std::uintptr_t> order; // most recently used first
    static inline std::unordered_map<std::uintptr_t, std::list<std::uintptr_t>::iterator> where;
};

// A number that tells the cache when somebody reads it. Otherwise it is a normal T of the same size.
template <class T>
class Cell {
public:
    Cell(T value = T{}) : value_(value) {}
    operator T() const {
        Cache::touch(this, sizeof(T));
        return value_;
    }

private:
    T value_;
};
