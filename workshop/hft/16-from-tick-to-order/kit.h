#pragma once
#include <array>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <span>

// You do not need to change this file.

// Reads the fields of a packet, one after another. All numbers are big-endian.
// When something is missing it gives 0, and ok() is false from then on.
class Reader {
public:
    explicit Reader(std::span<const std::byte> packet) : rest_(packet) {}

    char letter() { return static_cast<char>(number(1)); }
    std::uint16_t u16() { return static_cast<std::uint16_t>(number(2)); }
    std::uint32_t u32() { return static_cast<std::uint32_t>(number(4)); }
    std::uint64_t u64() { return number(8); }

    bool ok() const { return ok_; }
    std::size_t left() const { return rest_.size(); }

private:
    std::uint64_t number(std::size_t bytes) {
        if (bytes > rest_.size()) ok_ = false;
        if (!ok_) return 0;
        std::uint64_t value = 0;
        for (std::byte b : rest_.first(bytes)) value = value << 8 | std::to_integer<std::uint64_t>(b);
        rest_ = rest_.subspan(bytes);
        return value;
    }
    std::span<const std::byte> rest_;
    bool ok_ = true;
};

// An order that goes out.
struct Order {
    std::uint64_t cause; // the number of the last message in the packet that led to it
    char side;           // 'B' or 'S'
    std::uint32_t price, quantity;
    bool operator==(const Order&) const = default;
};

// The wire to the exchange. It has room for one night and never asks for memory.
class Out {
public:
    void send(const Order& order) {
        if (count_ == orders_.size()) {
            std::cout << "More than " << orders_.size() << " orders were sent in one night. Something runs wild." << std::endl;
            std::_Exit(1);
        }
        orders_[count_++] = order;
    }
    std::span<const Order> sent() const { return std::span(orders_).first(count_); }

private:
    std::array<Order, 4096> orders_{};
    std::size_t count_ = 0;
};
