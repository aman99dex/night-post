#include "kit.h"
#include <algorithm>
#include <array>
#include <bit>
#include <cstddef>
#include <cstdint>
#include <map>
#include <span>
#include <vector>

// One side of the book: a quantity for each price, and one bit for each price where somebody stands.
class Half {
public:
    void add(std::uint32_t price, std::uint32_t quantity) {
        quantities_[price] += quantity;
        marks_[price / 64] |= std::uint64_t{1} << (price % 64);
    }
    void take(std::uint32_t price, std::uint32_t quantity) {
        if ((quantities_[price] -= quantity) == 0) marks_[price / 64] &= ~(std::uint64_t{1} << (price % 64));
    }
    std::uint32_t at(std::uint32_t price) const { return quantities_[price]; }

    // 0 when the side is empty. No order has the price 0.
    std::uint32_t lowest() const {
        for (std::uint32_t i = 0; i < 16; ++i) {
            if (marks_[i]) return i * 64 + static_cast<std::uint32_t>(std::countr_zero(marks_[i]));
        }
        return 0;
    }
    std::uint32_t highest() const {
        for (std::uint32_t i = 16; i-- > 0;) {
            if (marks_[i]) return i * 64 + 63 - static_cast<std::uint32_t>(std::countl_zero(marks_[i]));
        }
        return 0;
    }

private:
    std::array<std::uint32_t, 1024> quantities_{};
    std::array<std::uint64_t, 16> marks_{};
};

// From the bytes of the feed to the orders. The rules are in task.md.
class Trader {
public:
    void on_packet(std::span<const std::byte> packet, Out& out) {
        if (!whole(packet)) return;
        const std::uint64_t number = Reader(packet).u64();
        if (number > next_) keep(number, packet);
        if (number != next_) return;
        apply(packet, out);
        for (auto it = early_.find(next_); it != early_.end(); it = early_.find(next_)) {
            apply(it->second, out);
            early_.erase(it);
        }
    }

private:
    struct Resting {
        char side;
        std::uint32_t price, quantity;
    };

    // Walks through the packet without changing anything.
    static bool whole(std::span<const std::byte> packet) {
        Reader in(packet);
        in.u64();
        for (int left = in.u16(); left > 0; --left) {
            const char kind = in.letter();
            const std::uint32_t id = in.u32();
            if (id >= 8192) return false;
            if (kind == 'A') {
                in.letter();
                if (in.u16() >= 1024) return false;
                in.u32();
            } else if (kind == 'X') {
                in.u32();
            } else if (kind != 'D') {
                return false;
            }
        }
        return in.ok() && in.left() == 0 && packet.size() <= 256;
    }

    void keep(std::uint64_t number, std::span<const std::byte> packet) { early_[number].assign(packet.begin(), packet.end()); }

    void apply(std::span<const std::byte> packet, Out& out) {
        Reader in(packet);
        next_ = in.u64();
        for (int left = in.u16(); left > 0; --left, ++next_) {
            const char kind = in.letter();
            const std::uint32_t id = in.u32();
            Resting& r = resting_[id];
            if (kind == 'A') {
                r.side = in.letter();
                r.price = in.u16();
                r.quantity = in.u32();
                half(r.side).add(r.price, r.quantity);
            } else {
                const std::uint32_t part = kind == 'X' ? std::min(in.u32(), r.quantity) : r.quantity;
                half(r.side).take(r.price, part);
                r.quantity -= part;
            }
        }
        decide(out);
    }

    void decide(Out& out) {
        const char before = signal_;
        const std::uint32_t bid = bids_.highest(), ask = asks_.lowest();
        signal_ = ' ';
        if (bid && ask) {
            const std::uint64_t b = bids_.at(bid), a = asks_.at(ask);
            if (b >= 4 * a) signal_ = 'B';
            else if (a >= 4 * b) signal_ = 'S';
        }
        if (signal_ == ' ' || signal_ == before) return;
        const bool buy = signal_ == 'B';
        const std::uint32_t price = buy ? ask : bid;
        const std::uint32_t quantity = std::min(10u, buy ? asks_.at(ask) : bids_.at(bid));
        const int after = position_ + (buy ? static_cast<int>(quantity) : -static_cast<int>(quantity));
        if (after < -40 || after > 40) return;
        position_ = after;
        out.send({next_ - 1, signal_, price, quantity});
    }

    Half& half(char side) { return side == 'B' ? bids_ : asks_; }

    std::uint64_t next_ = 1; // the number that comes next
    std::map<std::uint64_t, std::vector<std::byte>> early_; // new memory for every early packet
    std::array<Resting, 8192> resting_{}; // by id
    Half bids_, asks_;
    char signal_ = ' '; // after the last packet: 'B', 'S' or ' ' for none
    int position_ = 0;
};
