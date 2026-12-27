#include "num.h"
#include <cstdint>
inline std::int64_t raw(Num n) { return n.for_the_check(); }
#pragma GCC poison for_the_check
#include "task.cpp"
#include <algorithm>
#include <array>
#include <cstdlib>
#include <iostream>
#include <random>
#include <string>
#include <vector>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
std::string text(Num n) { return std::to_string(raw(n)); }
bool same(Num a, std::int64_t b) { return raw(a) == b; }

int main() {
    std::mt19937 dice(9);

    // net
    std::vector<Trade> trades;
    std::int64_t want = 0;
    for (int i = 0; i < 10'000; ++i) {
        const std::int64_t q = 1 + dice() % 900;
        const bool buy = dice() % 2;
        trades.push_back({buy ? 'B' : 'S', q});
        want += buy ? q : -q;
    }
    need(same(net({}), 0) && same(net({{'B', 7}}), 7) && same(net({{'S', 7}}), -7), "net should be 7 after one buy of 7, and -7 after one sell of 7. It is " + text(net({{'B', 7}})) + " and " + text(net({{'S', 7}})) + ".");
    guesses = 0;
    const Num got = net(trades);
    const long net_guesses = guesses;
    need(same(got, want), "net of 10,000 trades should be " + std::to_string(want) + ", but it is " + text(got) + ".");
    need(net_guesses == 0, "net is right, but for 10,000 trades the way of the program depended on the data " + std::to_string(net_guesses) + " times. The sides have no pattern, so about half of the guesses are wrong.\nCan the side be a factor in a calculation, 1 or -1?");

    // clamp
    guesses = 0;
    for (std::int64_t x = -12; x <= 12; ++x) {
        for (std::int64_t low : {-5, 0, 3}) {
            for (std::int64_t high : {3, 4, 9}) {
                const std::int64_t right = x < low ? low : x > high ? high : x;
                const Num c = clamp(x, low, high);
                need(same(c, right), "clamp(" + std::to_string(x) + ", " + std::to_string(low) + ", " + std::to_string(high) + ") should be " + std::to_string(right) + ", but it is " + text(c) + ".");
            }
        }
    }
    need(guesses == 0, "clamp is right, but it still asks questions about the data: " + std::to_string(guesses) + " times in 225 calls.\nWrite a small helper: pick(yes, a, b) is b + (a - b) * yes.num().");

    // level
    std::array<Num, 64> stairs;
    std::array<std::int64_t, 64> plain{};
    std::int64_t at = 1000;
    for (std::size_t i = 0; i < 64; ++i) {
        at += dice() % 4; // some stairs have the same height
        stairs[i] = plain[i] = at;
    }
    guesses = 0;
    long most = 0;
    for (std::int64_t price = 995; price <= at + 5; ++price) {
        std::size_t right = 0;
        for (std::int64_t s : plain) right += s <= price;
        comparisons = 0;
        const std::size_t count = level(stairs, price);
        most = std::max(most, comparisons);
        need(count == right, "level should be " + std::to_string(right) + " for the price " + std::to_string(price) + ", but it is " + std::to_string(count) + ". The stairs go from " + std::to_string(plain[0]) + " to " + std::to_string(at) + ", and a stair with exactly this price counts too.");
    }
    need(guesses == 0, "level is right, but its way depended on the data " + std::to_string(guesses) + " times. A search by halves can always go the same number of rounds. Only the place where it looks depends on the data.");
    need(most <= 7, "level asks nothing about the data now, but it compares " + std::to_string(most) + " times. 7 are enough: look at the middle and throw half of the stairs away, without an if.");
    std::cout << "10,000 trades, 225 clamps and a search in 7 comparisons, without one question about the data." << std::endl;
}
