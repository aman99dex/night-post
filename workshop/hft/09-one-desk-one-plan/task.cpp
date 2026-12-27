#include <cstdint>
#include <memory>

struct Quote {
    std::int64_t bid, ask;
};
enum class Act { wait, buy, sell };

struct Strategy {
    virtual ~Strategy() = default;
    virtual Act decide(const Quote& quote) = 0;
    virtual void on_trade(int) {}
};

// Buys when bid and ask are close together.
struct Tight : Strategy {
    std::int64_t widest;
    explicit Tight(std::int64_t w) : widest(w) {}
    Act decide(const Quote& quote) override { return quote.ask - quote.bid <= widest ? Act::buy : Act::wait; }
};

// Buys when the bid climbs, sells when it falls, and stops after a few trades.
struct Climber : Strategy {
    std::int64_t last = 0;
    std::int64_t left;
    explicit Climber(int trades) : left(trades) {}
    Act decide(const Quote& quote) override {
        const std::int64_t before = last;
        last = quote.bid;
        if (before == 0 || left <= 0 || quote.bid == before) return Act::wait;
        return quote.bid > before ? Act::buy : Act::sell;
    }
    void on_trade(int quantity) override { left -= quantity; }
};

// What a strategy must be able to do. So far it accepts everything.
template <class S>
concept Decides = true;

// A desk with one strategy.
template <Decides S>
class Desk {
public:
    explicit Desk(S strategy) : strategy_(std::make_unique<S>(strategy)) {}

    Act on_quote(const Quote& quote) { return strategy_->decide(quote); }
    void on_trade(int quantity) { strategy_->on_trade(quantity); }

private:
    std::unique_ptr<Strategy> strategy_;
};
