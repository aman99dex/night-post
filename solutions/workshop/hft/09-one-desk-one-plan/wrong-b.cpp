#include <concepts>
#include <cstdint>
#include <utility>

struct Quote {
    std::int64_t bid, ask;
};
enum class Act { wait, buy, sell };

// Buys when bid and ask are close together.
struct Tight {
    std::int64_t widest;
    explicit Tight(std::int64_t w) : widest(w) {}
    Act decide(const Quote& quote) { return quote.ask - quote.bid <= widest ? Act::buy : Act::wait; }
};

// Buys when the bid climbs, sells when it falls, and stops after a few trades.
struct Climber {
    std::int64_t last = 0;
    std::int64_t left;
    explicit Climber(int trades) : left(trades) {}
    Act decide(const Quote& quote) {
        const std::int64_t before = last;
        last = quote.bid;
        if (before == 0 || left <= 0 || quote.bid == before) return Act::wait;
        return quote.bid > before ? Act::buy : Act::sell;
    }
    void on_trade(int quantity) { left -= quantity; }
};

// What a strategy must be able to do.
template <class S>
concept Decides = requires(S s, const Quote& q) {
    { s.decide(q) } -> std::same_as<Act>;
    s.on_trade(1); // now everybody must have it
};

// A desk with one strategy.
template <Decides S>
class Desk {
public:
    explicit Desk(S strategy) : strategy_(std::move(strategy)) {}

    Act on_quote(const Quote& quote) { return strategy_.decide(quote); }
    void on_trade(int quantity) {
        if constexpr (requires { strategy_.on_trade(quantity); }) strategy_.on_trade(quantity);
    }

private:
    S strategy_;
};
