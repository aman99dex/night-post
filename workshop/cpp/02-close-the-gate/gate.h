#pragma once
#include <stdexcept>

// The gate of the yard. You do not need to change this file.
class Gate {
public:
    void open() { is_open_ = true; ++opened; }
    void close() { is_open_ = false; ++closed; }
    // A cart drives through. It hurts when the gate is closed.
    void drive_through() { if (!is_open_) ++bumps; }

    bool is_open() const { return is_open_; }
    int opened = 0, closed = 0, bumps = 0;

private:
    bool is_open_ = false;
};

struct Cart {
    int crates;
    int weight;
};

struct TooHeavy : std::runtime_error {
    TooHeavy() : std::runtime_error("this cart is too heavy for the yard") {}
};
