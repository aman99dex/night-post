#pragma once
#include <compare>

// A time of the night in minutes. It counts how often two times are compared.
struct Time {
    int minutes = 0;
    static inline long looks = 0;
    friend std::strong_ordering operator<=>(const Time& a, const Time& b) {
        ++looks;
        return a.minutes <=> b.minutes;
    }
    friend bool operator==(const Time& a, const Time& b) {
        ++looks;
        return a.minutes == b.minutes;
    }
};

// A letter. It counts how often anyone puts a letter on the scale.
struct Letter {
    int number;
    int grams;
    static inline long weighed = 0;
    int weigh() const {
        ++weighed;
        return grams;
    }
};
