#pragma once
#include <cstdint>

// How often the way of the program depended on the data, and how often two numbers were compared.
inline long guesses = 0, comparisons = 0;

// 1 or 0. It works like an ordinary number in every calculation, and it is counted when it decides the way.
class Bit {
public:
    explicit Bit(bool one) : one_(one) {}
    operator std::int64_t() const { return one_; }
    explicit operator bool() const {
        ++guesses;
        return one_;
    }

private:
    bool one_;
};

// The answer of a comparison.
class Yes {
public:
    explicit Yes(bool yes) : yes_(yes) {}
    Bit num() const { return Bit(yes_); }     // 1 or 0, a number for calculations
    explicit operator bool() const {          // used by if, while, ? :, && and ||
        ++guesses;
        return yes_;
    }
    Yes operator!() const { return Yes(!yes_); }
    friend Yes operator&(Yes a, Yes b) { return Yes(a.yes_ & b.yes_); }
    friend Yes operator|(Yes a, Yes b) { return Yes(a.yes_ | b.yes_); }

private:
    bool yes_;
};

// A whole number from the harbour. It works like std::int64_t. You do not need to change this file.
class Num {
public:
    Num(std::int64_t value = 0) : value_(value) {}
    Num(Bit bit) : value_(bit) {}

    friend Num operator+(Num a, Num b) { return a.value_ + b.value_; }
    friend Num operator-(Num a, Num b) { return a.value_ - b.value_; }
    friend Num operator*(Num a, Num b) { return a.value_ * b.value_; }
    Num operator-() const { return -value_; }
    Num& operator+=(Num b) { return *this = *this + b; }
    Num& operator-=(Num b) { return *this = *this - b; }

    friend Yes operator<(Num a, Num b) { return ask(a.value_ < b.value_); }
    friend Yes operator<=(Num a, Num b) { return ask(a.value_ <= b.value_); }
    friend Yes operator>(Num a, Num b) { return ask(a.value_ > b.value_); }
    friend Yes operator>=(Num a, Num b) { return ask(a.value_ >= b.value_); }
    friend Yes operator==(Num a, Num b) { return ask(a.value_ == b.value_); }
    friend Yes operator!=(Num a, Num b) { return ask(a.value_ != b.value_); }

    std::int64_t for_the_check() const { return value_; }

private:
    static Yes ask(bool answer) {
        ++comparisons;
        return Yes(answer);
    }
    std::int64_t value_;
};
