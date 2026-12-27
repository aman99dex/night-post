#pragma once
#include <array>
#include <cstddef>
#include <cstdlib>
#include <iostream>

// How many places of a Row were visited.
inline long looks = 0;
// How many bytes all Rows have together.
inline std::size_t in_rows = 0;

// An array that starts with zeros, counts visits and complains about a place that is not there.
// You do not need to change this file.
template <class T, std::size_t N>
class Row {
public:
    Row() { in_rows += sizeof *this; }
    T& operator[](std::size_t i) { return at(*this, i); }
    const T& operator[](std::size_t i) const { return at(*this, i); }

private:
    template <class Self>
    static auto& at(Self& self, std::size_t i) {
        ++looks;
        if (i >= N) {
            std::cout << "A Row with " << N << " places was asked for place " << i << "." << std::endl;
            std::_Exit(1);
        }
        return self.places_[i];
    }
    std::array<T, N> places_{};
};
