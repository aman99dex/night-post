#include "watched.h"
#include <atomic>
#include <optional>

// A board with 4 hooks. Many clerks hang cards on it and look at it, all without a lock.
class Board {
public:
    static constexpr int hooks = 4;

    // Hangs a card with this number on the next free hook. False when the board is full.
    bool hang(int number) {
        int hook = next_.load(std::memory_order_acquire); // stronger orders do not make two steps into one
        if (hook >= hooks) return false;
        next_.store(hook + 1, std::memory_order_release);
        cards_[hook].write(number);
        ready_[hook].store(true, std::memory_order_release); // the card goes along with the flag
        return true;
    }

    // The number on the card at this hook, or nothing when no card is ready there.
    std::optional<int> look(int hook) const {
        if (!ready_[hook].load(std::memory_order_acquire)) return std::nullopt;
        return cards_[hook].read();
    }

private:
    watched::atomic<int> next_{0};        // the next free hook
    watched::atomic<bool> ready_[hooks];  // is the card on this hook finished?
    watched::plain<int> cards_[hooks];    // an ordinary variable each
};
