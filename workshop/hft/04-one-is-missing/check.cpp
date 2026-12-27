#include "task.cpp"
#include <algorithm>
#include <cstdlib>
#include <iostream>
#include <random>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
using Words = std::vector<std::string>;
std::string word(std::uint64_t n) { return "m" + std::to_string(n); }
Packet pack(std::uint64_t first, std::uint64_t last) {
    Packet p{first, {}};
    for (auto n = first; n <= last; ++n) p.messages.push_back(word(n));
    return p;
}
std::string show(const Words& words) {
    std::string s;
    for (std::size_t i = 0; i < words.size() && i < 12; ++i) s += (i ? " " : "") + words[i];
    return words.empty() ? "nothing" : words.size() > 12 ? s + " ..." : s;
}
std::string show(const std::optional<Hole>& h) {
    return !h ? "nothing" : h->first == h->last ? "number " + std::to_string(h->first) : "the numbers " + std::to_string(h->first) + " to " + std::to_string(h->last);
}

// Sends packets to one feed and compares, with the whole story in the message.
struct Try {
    int point;
    Feed feed;
    std::string story;
    void send(std::uint64_t first, std::uint64_t last, std::uint64_t out_first, std::uint64_t out_last) {
        Packet p = pack(first, last);
        story += "    " + (p.messages.empty() ? "heartbeat, next is " + std::to_string(first) : show(p.messages)) + "\n";
        Words got = feed.on_packet(p), want = pack(out_first, out_last).messages;
        need(got == want, "Point " + std::to_string(point) + ": these packets came in, one per line:\n" + story + "After the last one, on_packet should give " + show(want) + ", but it gave " + show(got) + ".");
    }
    void hole(std::uint64_t first, std::uint64_t last) {
        auto got = feed.missing();
        bool ok = first ? got && got->first == first && got->last == last : !got;
        need(ok, "Point " + std::to_string(point) + ": these packets came in, one per line:\n" + story + "missing() should be " + show(first ? std::optional(Hole{first, last}) : std::nullopt) + ", but it is " + show(got) + ".");
    }
};

int main() {
    {
        Try t{1, {}, ""};
        t.send(1, 2, 1, 2);
        t.send(1, 2, 1, 0); // line B
        t.send(3, 3, 3, 3);
        t.send(2, 5, 4, 5); // half old, half new
        t.send(4, 5, 1, 0);
        t.hole(0, 0);
    }
    {
        Try t{2, {}, ""};
        t.send(1, 1, 1, 1);
        t.send(3, 4, 1, 0);
        t.send(3, 4, 1, 0);
        t.send(6, 6, 1, 0);
        t.send(2, 2, 2, 4);
        t.send(5, 5, 5, 6);
        t.send(3, 6, 1, 0);
        t.send(7, 7, 7, 7);
    }
    {
        Try t{3, {}, ""};
        t.hole(0, 0);
        t.send(4, 5, 1, 0);
        t.hole(1, 3);
        t.send(9, 9, 1, 0);
        t.hole(1, 3);
        t.send(2, 2, 1, 0);
        t.hole(1, 1);
        t.send(1, 1, 1, 2);
        t.hole(3, 3);
        t.send(3, 3, 3, 5);
        t.hole(6, 8);
        t.send(6, 8, 6, 9);
        t.hole(0, 0);
    }
    {
        Try t{4, {}, ""};
        t.send(1, 0, 1, 0);
        t.hole(0, 0);
        t.send(1, 3, 1, 3);
        t.send(6, 5, 1, 0);
        t.hole(4, 5);
        t.send(2, 1, 1, 0); // an old heartbeat, late
        t.hole(4, 5);
        t.send(5, 5, 1, 0);
        t.hole(4, 4);
        t.send(4, 4, 4, 5);
        t.hole(0, 0);
        t.send(6, 5, 1, 0);
        t.hole(0, 0);
    }

    // two bad lines for a whole evening
    constexpr std::uint64_t last = 5'000;
    std::mt19937 dice(42);
    Feed feed;
    Words out;
    auto feed_it = [&](const Packet& p) {
        for (auto& m : feed.on_packet(p)) out.push_back(m);
    };
    std::vector<std::pair<std::uint64_t, Packet>> air; // when it arrives, and what
    for (int line = 0; line < 2; ++line) {
        for (std::uint64_t at = 1; at <= last;) {
            std::uint64_t end = std::min<std::uint64_t>(last, at + dice() % 6);
            if (dice() % 10 != 0) air.push_back({at * 2 + dice() % 40, pack(at, end)});
            at = end + 1;
        }
    }
    std::ranges::stable_sort(air, {}, [](auto& a) { return a.first; });
    air.push_back({0, Packet{last + 1, {}}});
    for (auto& [_, p] : air) feed_it(p);
    int asked = 0;
    while (auto hole = feed.missing()) {
        need(hole->first <= hole->last && hole->last <= last && ++asked <= 2'000, "A whole evening with 5,000 messages: missing() still says " + show(hole) + ", after all holes were sent again.");
        feed_it(pack(hole->first, hole->last));
    }
    for (std::uint64_t n = 1; n <= last; ++n) {
        need(out.size() >= n, "A whole evening with 5,000 messages on two bad lines: only " + std::to_string(out.size()) + " came out, and missing() says that nothing is missing.");
        need(out[n - 1] == word(n), "A whole evening with 5,000 messages on two bad lines: place " + std::to_string(n) + " in the output should be " + word(n) + ", but it is " + out[n - 1] + ".");
    }
    need(out.size() == last, "A whole evening: 5,000 messages went in, but " + std::to_string(out.size()) + " came out.");
    std::cout << "5,000 messages, two bad lines. Some were lost on both, and the exchange was asked " << asked << " times to send a hole again." << std::endl;
}
