#include "kit.h"
#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <map>
#include <span>

// From the bytes of the feed to the orders. The rules are in task.md.
class Trader {
public:
    void on_packet(std::span<const std::byte> packet, Out& out) {
        Reader in(packet);
        std::uint64_t number = in.u64();
        const int count = in.u16();
        for (int i = 0; i < count; ++i, ++number) {
            const char kind = in.letter();
            const std::uint32_t id = in.u32();
            if (kind == 'A') {
                const char side = in.letter();
                const std::uint32_t price = in.u16(), quantity = in.u32();
                resting_[id] = {side, price, quantity};
                levels(side)[price] += quantity;
            } else if (kind == 'X') {
                less(id, in.u32());
            } else if (kind == 'D') {
                less(id, resting_[id].quantity);
            }
            decide(number, out);
        }
    }

private:
    struct Resting {
        char side;
        std::uint32_t price, quantity;
    };

    std::map<std::uint32_t, std::uint32_t>& levels(char side) { return side == 'B' ? bids_ : asks_; }

    void less(std::uint32_t id, std::uint32_t quantity) {
        Resting& r = resting_[id];
        r.quantity -= quantity;
        auto& side = levels(r.side);
        if ((side[r.price] -= quantity) == 0) side.erase(r.price);
        if (r.quantity == 0) resting_.erase(id);
    }

    void decide(std::uint64_t cause, Out& out) {
        if (bids_.empty() || asks_.empty()) return;
        const auto [bid, bid_quantity] = *bids_.rbegin();
        const auto [ask, ask_quantity] = *asks_.begin();
        if (bid_quantity >= 4 * ask_quantity) out.send({cause, 'B', ask, std::min(10u, ask_quantity)});
        else if (ask_quantity >= 4 * bid_quantity) out.send({cause, 'S', bid, std::min(10u, bid_quantity)});
    }

    std::map<std::uint32_t, Resting> resting_;            // id to order
    std::map<std::uint32_t, std::uint32_t> bids_, asks_;  // price to quantity
};
