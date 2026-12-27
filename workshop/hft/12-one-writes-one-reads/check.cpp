#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <random>
#include <string>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
void calm() { need(two::trouble.empty(), "Point 1: " + two::trouble); }
std::string show(const std::optional<int>& l) { return l ? std::to_string(*l) : "nothing"; }

int main() {
    // the logic, and the orders
    {
        Ring<int, 8> ring;
        auto push = [&](int n) { return two::as(0, [&] { return ring.push(n); }); };
        auto pop = [&] { return two::as(1, [&] { return ring.pop(); }); };
        need(!pop(), "pop on an empty ring should give nothing.");
        int in = 0, out = 0;
        for (int round = 0; round < 5; ++round) {
            for (; in - out < 8; ++in) need(push(in), "The ring holds " + std::to_string(in - out) + " letters and has 8 places, but push returned false.");
            need(!push(999), "All 8 places are full, but push accepted one more letter.");
            for (int i = 0; i < 5 + round % 4; ++i) {
                auto got = pop();
                need(got == out, "pop should give letter " + std::to_string(out) + ", but it gave " + show(got) + ".");
                ++out;
            }
            calm();
        }
    }

    // both threads at any speed, sometimes one in the middle of the other
    {
        Ring<int, 4> ring;
        std::mt19937 dice(12);
        int in = 0, out = 0;
        std::string wrong;
        auto push = [&] { two::as(0, [&] { if (ring.push(in)) ++in; }); };
        auto pop = [&] {
            two::as(1, [&] {
                auto got = ring.pop();
                if (!got) return;
                if (*got != out && wrong.empty()) wrong = "The reader should get letter " + std::to_string(out) + ", but it got " + show(got) + ". The two threads were in push and pop at the same moment.";
                ++out;
            });
        };
        for (int step = 0; step < 100'000; ++step) {
            const bool writer = dice() % 2;
            if (dice() % 3 == 0) two::meanwhile = [&, writer] { writer ? pop() : push(); };
            writer ? push() : pop();
            two::meanwhile = nullptr;
            if (!wrong.empty()) need(false, wrong);
            if (in - out < 0 || in - out > 4) need(false, "The ring has 4 places, but " + std::to_string(in - out) + " letters are on their way.");
        }
        calm();
        need(in > 10'000, "In 100,000 steps only " + std::to_string(in) + " letters were pushed. push refuses although there is room.");
    }
    need(two::strongest == 0, "Point 1: this is correct, but memory_order_seq_cst was used, on purpose or because no order was named. On x86 such a store costs 20 cycles or more. Name the weakest order that is enough in each place.");

    // questions
    {
        Ring<int, 8> ring;
        two::questions = {};
        int in = 0, out = 0;
        constexpr long rounds = 100;
        for (int round = 0; round < rounds; ++round) {
            for (int i = 0; i < 8; ++i) need(two::as(0, [&] { return ring.push(in++); }), "The ring is empty, so 8 letters should fit.");
            for (int i = 0; i < 8; ++i) need(two::as(1, [&] { return ring.pop(); }) == out++, "The letters should come out in order.");
        }
        calm();
        const auto [writer, reader] = two::questions;
        need(writer > 0 && reader > 0 && two::letters_read > 0, "Keep two::atomic for the two counters and two::plain for the places. With other types the check cannot see what the threads know.");
        need(writer <= 2 * rounds && reader <= 2 * rounds, "Point 2: 8 letters were pushed and then 8 popped, 100 times. The writer looked at the counter of the reader " + std::to_string(writer) + " times, and the reader at the counter of the writer " + std::to_string(reader) + " times. 200 are allowed for each.\nEach side can keep the last value it saw in a normal member, and ask again only when that old value says full or empty.");
        std::cout << "800 letters. The writer asked " << writer << " times for news, the reader " << reader << " times." << std::endl;
    }
}
