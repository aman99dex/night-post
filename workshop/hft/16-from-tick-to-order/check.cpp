#include "count_new.h"
#include "task.cpp"
#include <algorithm>
#include <fstream>
#include <memory>
#include <string>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string show(const Order& o) {
    return (o.side == 'B' ? "buy " : "sell ") + std::to_string(o.quantity) + " at " + std::to_string(o.price) + ", cause " + std::to_string(o.cause);
}
std::string show(std::span<const Order> orders) {
    std::string s;
    for (std::size_t i = 0; i < orders.size() && i < 8; ++i) s += "\n    " + show(orders[i]);
    return orders.empty() ? "\n    no order" : orders.size() > 8 ? s + "\n    ..." : s;
}

// Writes a packet, and tells what is in it.
struct Pack {
    std::uint64_t first;
    std::uint16_t count = 0;
    std::vector<std::byte> body;
    std::string text;
    explicit Pack(std::uint64_t number) : first(number) {}
    void put(std::uint64_t value, int bytes) {
        for (int i = bytes - 1; i >= 0; --i) body.push_back(static_cast<std::byte>(value >> (8 * i) & 255));
    }
    void say(const std::string& what) {
        text += (count++ ? ", " : "") + what;
    }
    Pack& add(std::uint32_t id, char side, std::uint32_t price, std::uint32_t quantity) {
        put('A', 1), put(id, 4), put(static_cast<unsigned char>(side), 1), put(price, 2), put(quantity, 4);
        say("A " + std::to_string(id) + " " + side + " " + std::to_string(quantity) + " at " + std::to_string(price));
        return *this;
    }
    Pack& part(std::uint32_t id, std::uint32_t quantity) {
        put('X', 1), put(id, 4), put(quantity, 4);
        say("X " + std::to_string(id) + " less " + std::to_string(quantity));
        return *this;
    }
    Pack& gone(std::uint32_t id) {
        put('D', 1), put(id, 4);
        say("D " + std::to_string(id));
        return *this;
    }
    std::vector<std::byte> bytes() const {
        Pack head(0);
        head.put(first, 8), head.put(count, 2);
        for (std::byte b : body) head.body.push_back(b);
        return head.body;
    }
};

struct Try {
    std::string rule;
    std::unique_ptr<Trader> trader = std::make_unique<Trader>();
    std::unique_ptr<Out> out = std::make_unique<Out>();
    std::string story;
    std::vector<Order> want;
    explicit Try(const std::string& r) : rule(r) {}

    void raw(const std::vector<std::byte>& bytes, const std::string& what, const std::vector<Order>& more = {}) {
        story += "    " + what + "\n";
        want.insert(want.end(), more.begin(), more.end());
        trader->on_packet(bytes, *out);
        const auto got = out->sent();
        need(std::ranges::equal(got, want), rule + "\nThese packets came in (number of the first message: messages):\n" + story + "Up to now this should be sent:" + show(want) + "\nBut this was sent:" + show(got));
    }
    void send(const Pack& p, const std::vector<Order>& more = {}) { raw(p.bytes(), std::to_string(p.first) + ": " + p.text, more); }
};

int main() {
    const Pack start = Pack(1).add(1, 'B', 500, 40).add(2, 'S', 503, 30);

    {
        Try t("The basics: read the packet, keep the book, decide.");
        t.send(start);
        t.send(Pack(3).add(3, 'B', 501, 160), {{3, 'B', 503, 10}});
        t.send(Pack(4).gone(3));
        t.send(Pack(5).part(1, 34), {{5, 'S', 500, 6}});
    }
    {
        Try t("Rule 1: every packet comes on two lines.");
        const Pack two = Pack(3).add(3, 'B', 500, 80), three = Pack(4).gone(1);
        t.send(start);
        t.send(start);
        t.send(two, {{3, 'B', 503, 10}});
        t.send(two);
        t.send(three);
        t.send(two);
        t.send(start);
    }
    {
        Try t("Rule 1: packets overtake each other. The early ones have to wait.");
        t.send(Pack(4).add(4, 'S', 502, 20));
        t.send(Pack(4).add(4, 'S', 502, 20));
        t.send(Pack(5).gone(4));
        t.send(start);
        t.send(Pack(3).add(3, 'B', 501, 80), {{4, 'B', 502, 10}});
        t.send(Pack(6).add(5, 'B', 501, 40), {{6, 'B', 503, 10}});
    }
    {
        Try t("Rule 1: up to 32 packets can wait for an earlier one.");
        std::vector<Pack> many;
        for (std::uint32_t i = 0; i < 33; ++i) many.push_back(Pack(3 + i).add(10 + i, 'B', 500, 1));
        for (std::size_t i = 32; i >= 1; --i) t.send(many[i]);
        t.send(start);
        t.send(Pack(3).add(10, 'B', 500, 80), {{3, 'B', 503, 10}});
        t.send(Pack(36).gone(2));
        t.send(Pack(37).add(60, 'S', 503, 38), {{37, 'B', 503, 10}}); // 40 + 80 + 32 = 152 = 4 * 38
    }
    {
        Try t("Rule 2: a damaged copy counts as if it never came.");
        const Pack good = Pack(3).add(3, 'B', 500, 80).add(4, 'B', 500, 7);
        t.send(start);
        auto bytes = good.bytes();
        t.raw({bytes.begin(), bytes.end() - 3}, "3: the same as below, but the last 3 bytes are missing");
        t.raw({bytes.begin(), bytes.begin() + 7}, "only 7 bytes, not even a whole number");
        t.raw({}, "nothing at all");
        auto more = bytes;
        more.push_back(std::byte{0});
        t.raw(more, "3: the same as below, but with one byte left over at the end");
        auto strange = bytes;
        strange[22] = std::byte{'Q'};
        t.raw(strange, "3: the same as below, but the second message has the unknown kind Q");
        t.send(good, {{4, 'B', 503, 10}});
    }
    {
        Try t("Rule 3: decide after the packet, not in the middle of it.");
        t.send(start);
        t.send(Pack(3).add(3, 'B', 501, 160).gone(3));
        t.send(Pack(5).gone(1).add(4, 'B', 500, 200), {{6, 'B', 503, 10}});
    }
    {
        Try t("Rule 4: send only when the signal changes.");
        t.send(start);
        t.send(Pack(3).add(3, 'B', 500, 80), {{3, 'B', 503, 10}});
        t.send(Pack(4).add(4, 'B', 500, 80));
        t.send(Pack(5).add(5, 'S', 503, 80));
        t.send(Pack(6).gone(5), {{6, 'B', 503, 10}});
        t.send(Pack(7).gone(2));
        t.send(Pack(8).add(6, 'S', 505, 3), {{8, 'B', 505, 3}});
        t.send(Pack(9).add(7, 'S', 504, 800), {{9, 'S', 500, 10}});
    }
    {
        Try t("Rule 5: the position stays between -40 and 40, and a refused signal still counts as seen.");
        t.send(Pack(1).add(1, 'B', 500, 40).add(2, 'S', 503, 9), {{2, 'B', 503, 9}});
        std::uint64_t n = 3;
        std::uint32_t id = 3;
        for (int i = 0; i < 4; ++i, n += 2, ++id) {
            t.send(Pack(n).add(id, 'S', 503, 30));
            if (i < 3) t.send(Pack(n + 1).gone(id), {{n + 1, 'B', 503, 9}});
            else t.send(Pack(n + 1).gone(id));
        }
        t.send(Pack(n++).part(2, 5)); // 4 would fit, but the signal is old
        t.send(Pack(n).add(id, 'S', 502, 160), {{n, 'S', 500, 10}});
        t.send(Pack(n + 1).add(id + 1, 'B', 501, 640), {{n + 1, 'B', 502, 10}});
    }

    // the whole night
    std::ifstream file("night.feed", std::ios::binary);
    std::vector<std::vector<std::byte>> packets;
    for (char head[2]; file.read(head, 2);) {
        const auto size = static_cast<std::size_t>(static_cast<unsigned char>(head[0]) << 8 | static_cast<unsigned char>(head[1]));
        packets.emplace_back(size);
        file.read(reinterpret_cast<char*>(packets.back().data()), static_cast<std::streamsize>(size));
    }
    std::ifstream list("orders.txt");
    std::vector<Order> want;
    for (Order o{}; list >> o.cause >> o.side >> o.price >> o.quantity;) want.push_back(o);
    need(packets.size() > 1'000 && want.size() > 100, "night.feed or orders.txt could not be read. Both belong into the folder of this exercise.");

    auto trader = std::make_unique<Trader>();
    auto out = std::make_unique<Out>();
    const long before = requests;
    for (const auto& p : packets) trader->on_packet(p, *out);
    const long asked = requests - before;
    const auto got = out->sent();
    for (std::size_t i = 0; i < std::max(want.size(), got.size()); ++i) {
        if (i < want.size() && i < got.size() && got[i] == want[i]) continue;
        need(false, "All the small stories are right. In the whole night, " + std::to_string(i) + " orders are right, and then number " + std::to_string(i + 1) + " differs.\n    it should be: " + (i < want.size() ? show(want[i]) : "nothing more") + "\n    it is:        " + (i < got.size() ? show(got[i]) : "nothing more"));
    }
    need(asked == 0, "Rule 6: all " + std::to_string(want.size()) + " orders of the night are right. But on_packet asked for new memory " + std::to_string(asked) + " times. The ids, the prices and the waiting packets all have a known limit, so everything fits into arrays.");
    std::cout << packets.size() << " packets came in and " << got.size() << " orders went out, every one as in the list of Viggo Stahl. No new memory." << std::endl;
}
