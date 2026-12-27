#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <string>
#include <type_traits>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

// Strategies that know nothing about your file. They have no base class.
struct Types {
    struct Plain { // no on_trade
        std::int64_t limit;
        Act decide(const Quote& q) { return q.ask < limit ? Act::buy : Act::sell; }
    };
    struct Counts { // with on_trade
        int seen = 0, traded = 0;
        Act decide(const Quote&) { return ++seen > 2 && traded < 5 ? Act::sell : Act::wait; }
        void on_trade(int quantity) { traded += quantity; }
    };
    struct SaysNothing { void decide(const Quote&) {} };
    struct SaysNumber { int decide(const Quote&) { return 1; } };
    struct WantsToChange { Act decide(Quote&) { return Act::wait; } };
    struct Mute { void on_trade(int) {} };
    using Number = int;
};

template <class S>
concept HasDesk = requires { typename Desk<S>; };

// A template, so that nothing in here is looked at before point 1 is done.
template <class T>
void rest() {
    using Plain = typename T::Plain;
    using Counts = typename T::Counts;

    need(Decides<Plain> && HasDesk<Plain>, "Point 2: a strategy without a base class and without on_trade was refused. It has `Act decide(const Quote&)`, and that is all a strategy needs.");
    need(Decides<Counts> && HasDesk<Counts>, "Point 2: a strategy with decide and on_trade, but without a base class, was refused.");
    need(!Decides<typename T::Number>, "Point 3: Decides<int> is true. An int cannot decide anything. Ask inside the concept whether `s.decide(q)` is allowed: requires(S s, const Quote& q) { ... }.");
    need(!Decides<typename T::Mute>, "Point 3: Decides is true for a type that has no decide at all.");
    need(!Decides<typename T::SaysNothing>, "Point 3: Decides is true for a type whose decide returns nothing. The result has to be an Act. Look up what `{ expression } -> std::same_as<Act>;` means.");
    need(!Decides<typename T::SaysNumber>, "Point 3: Decides is true for a type whose decide returns an int. It has to be exactly an Act.");
    need(!Decides<typename T::WantsToChange>, "Point 3: Decides is true for a type that wants to change the quote. The desk only has a const Quote&, so the concept must ask with one too.");
    need(!HasDesk<typename T::Number>, "Point 3: the concept is right, but Desk<int> is still allowed. Desk should ask for Decides.");

    if constexpr (Decides<Plain> && Decides<Counts>) {
        need(sizeof(Desk<Plain>) == sizeof(Plain) && sizeof(Desk<Counts>) == sizeof(Counts), "Point 2: a Desk should hold its strategy and nothing else. For a strategy of " + std::to_string(sizeof(Plain)) + " bytes the desk has " + std::to_string(sizeof(Desk<Plain>)) + " bytes.");
        Desk<Plain> plain(Plain{100});
        need(plain.on_quote({98, 99}) == Act::buy && plain.on_quote({99, 100}) == Act::sell, "Desk::on_quote should return what the strategy decides.");
        plain.on_trade(3); // must compile and do nothing
        Desk<Counts> counts(Counts{});
        counts.on_quote({1, 2});
        counts.on_quote({1, 2});
        need(counts.on_quote({1, 2}) == Act::sell, "Desk::on_quote should always ask the same strategy object. This one waits twice and then sells, but it still waits.");
        counts.on_trade(5);
        need(counts.on_quote({1, 2}) == Act::wait, "Point 4: the strategy has on_trade(int), but it never heard about the trade.");
    }
}

template <class S>
std::string size_of(const std::string& name) {
    return "    " + name + " has " + std::to_string(sizeof(S)) + " bytes" + (std::is_polymorphic_v<S> ? ", and 8 of them are the hidden pointer to the table\n" : "\n");
}

int main() {
    // the behaviour that must stay
    Desk<Tight> tight(Tight{2});
    need(tight.on_quote({100, 102}) == Act::buy && tight.on_quote({100, 103}) == Act::wait, "Tight should buy when ask - bid is at most `widest`, and wait otherwise.");
    Desk<Climber> climber(Climber{3});
    std::vector<Act> got;
    for (int bid : {50, 51, 51, 49}) got.push_back(climber.on_quote({bid, bid + 1}));
    need(got == std::vector{Act::wait, Act::buy, Act::wait, Act::sell}, "Climber should wait at the first quote, buy when the bid climbs, sell when it falls, and wait when it stays.");
    climber.on_trade(3);
    need(climber.on_quote({60, 61}) == Act::wait, "Point 4: Climber may trade 3 and has traded 3, but it goes on. Its on_trade was not called.");

    if constexpr (std::is_polymorphic_v<Tight> || std::is_polymorphic_v<Climber>) {
        std::cout << "Point 1: the strategies still have virtual functions.\n" << size_of<Tight>("Tight") << size_of<Climber>("Climber")
                  << "Every decision goes through the table, and the compiler cannot look behind it." << std::endl;
        return 1;
    } else {
        need(sizeof(Tight) == 8 && sizeof(Climber) == 16, "Point 1: without a table, Tight needs 8 bytes and Climber 16. Now they have " + std::to_string(sizeof(Tight)) + " and " + std::to_string(sizeof(Climber)) + ".");
        rest<Types>();
    }
}
