#pragma once

// Counts how many objects of a kind are alive. You do not need to change this file.
template <class T>
struct Counted {
    static inline int alive = 0;
    Counted() { ++alive; }
    ~Counted() { --alive; }
    Counted(const Counted&) = delete;
    Counted& operator=(const Counted&) = delete;
};

struct Lamp : Counted<Lamp> {};
