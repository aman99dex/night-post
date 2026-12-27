#pragma once
#include <string>
#include <utility>

// A letter that notices when it is copied. You do not need to change this file.
struct Letter {
    std::string town;
    int weight;
    int stamps = 0;

    static inline int copies = 0; // shared by all letters, like a class attribute in Python

    Letter(std::string town, int weight) : town(std::move(town)), weight(weight) {}
    Letter(const Letter& other) : town(other.town), weight(other.weight), stamps(other.stamps) { ++copies; }
    Letter& operator=(const Letter& other) {
        town = other.town;
        weight = other.weight;
        stamps = other.stamps;
        ++copies;
        return *this;
    }
};
