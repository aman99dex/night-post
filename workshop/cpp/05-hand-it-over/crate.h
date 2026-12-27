#pragma once
#include <string>
#include <utility>

// A crate that counts copies and moves. You do not need to change this file.
struct Crate {
    std::string content;
    int weight;

    static inline int copies = 0;
    static inline int moves = 0;

    Crate(std::string content, int weight) : content(std::move(content)), weight(weight) {}
    Crate(const Crate& other) : content(other.content), weight(other.weight) { ++copies; }
    Crate(Crate&& other) noexcept : content(std::move(other.content)), weight(std::exchange(other.weight, 0)) { ++moves; }
    Crate& operator=(const Crate& other) {
        content = other.content;
        weight = other.weight;
        ++copies;
        return *this;
    }
    Crate& operator=(Crate&& other) noexcept {
        content = std::move(other.content);
        weight = std::exchange(other.weight, 0);
        ++moves;
        return *this;
    }
};
