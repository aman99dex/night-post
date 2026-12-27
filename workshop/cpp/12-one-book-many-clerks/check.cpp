#include "task.cpp"
#include <cstdlib>
#include <ctime>
#include <future>
#include <iostream>
#include <latch>
#include <vector>

using namespace std::chrono_literals;

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}

// Runs a job on its own thread. When it is not done in time, says why and ends the program.
template <class Job>
void in_time(const std::string& say, Job job) {
    std::promise<void> done;
    auto ready = done.get_future();
    std::thread([&] { job(); done.set_value(); }).detach();
    need(ready.wait_for(8s) == std::future_status::ready, say);
}

// Milliseconds of processor time that this program has used. A thread that sleeps uses none.
#ifdef _WIN32
extern "C" __declspec(dllimport) void* __stdcall GetCurrentProcess();
extern "C" __declspec(dllimport) int __stdcall GetProcessTimes(void*, long long*, long long*, long long*, long long*);
long long busy_ms() {
    long long made, ended, kernel, user;
    GetProcessTimes(GetCurrentProcess(), &made, &ended, &kernel, &user);
    return (kernel + user) / 10'000;
}
#else
long long busy_ms() { return static_cast<long long>(std::clock()) * 1000 / CLOCKS_PER_SEC; }
#endif
// Watches the waiting threads for a moment. Who spins is busy in every round, so one quiet round is enough.
bool they_spin() {
    for (int round = 0; round < 4; ++round) {
        const long long before = busy_ms();
        std::this_thread::sleep_for(300ms);
        if (busy_ms() - before < 25) return false;
    }
    return true;
}

int main() {
    // The ledger
    static Ledger ledger;
    std::atomic<bool> working{true};
    in_time("The clerks at the ledger wait for each other forever. Does a function lock the same mutex twice?", [&] {
        constexpr int clerks = 4, each = 5;
        // Uses the lock once before the crowd comes. The std::shared_mutex of g++ on Windows can let two threads in
        // when its very first use happens in several threads at the same moment. That is no mistake of the player.
        (void)ledger.letters_for("Mill End");
        std::latch start(clerks + 1);
        std::vector<std::jthread> threads;
        for (int c = 0; c < clerks; ++c) threads.emplace_back([&] {
            start.arrive_and_wait();
            for (int i = 0; i < each; ++i) ledger.add("Mill End", 1);
        });
        start.arrive_and_wait();
        threads.clear(); // waits for all of them
        int got = ledger.letters_for("Mill End");
        need(got == clerks * each, "4 clerks added 5 letters each. The book says " + std::to_string(got) + " and not 20. Two clerks read the same old number, and one of the two letters was lost.");
    });
    need(!ledger.book().clash(), "The total is right this time, but two clerks were at the book together while one of them wrote.");
    in_time("Adding and reading at the same time never ends. Does letters_for wait for a mutex that nobody opens?", [&] {
        std::jthread reader([&] { while (working) {
            (void)ledger.letters_for("Mill End");
            std::this_thread::sleep_for(1ms); // lets the clerk have a turn
        } });
        for (int i = 0; i < 10; ++i) ledger.add("Mill End", 1);
        working = false;
    });
    need(!ledger.book().clash(), "Somebody read a page with letters_for while a clerk was writing in the book. Readers need the same lock.");
    in_time("In a busy hour the clerks at the ledger wait for each other forever.", [&] {
        constexpr int clerks = 4, each = 10'000;
        Book::slow = false;
        std::vector<std::jthread> threads;
        for (int c = 0; c < clerks; ++c) threads.emplace_back([&] { for (int i = 0; i < each; ++i) ledger.add("Low Bridge", 1); });
        threads.clear(); // waits for all of them
        Book::slow = true;
        int got = ledger.letters_for("Low Bridge");
        need(got == clerks * each, "In a busy hour 4 clerks added 10,000 letters each. The book says " + std::to_string(got) + " and not 40000. Is the mutex opened for a moment between reading and writing?");
    });

    // The arrivals
    in_time("Two crates had already arrived when the packer came and asked for 2. He sleeps forever, because the bell rang before he sat down. Look at the number before you sleep.", [] {
        Arrivals early;
        early.arrive();
        early.arrive();
        early.wait_for(2);
        early.wait_for(1);
        early.wait_for(0);
    });

    static Arrivals door;
    static std::atomic<int> packed{0};
    in_time("4 packers wait for 3 crates. 3 crates have arrived, but only some packers woke up. The last crate must wake all of them.", [] {
        std::vector<std::jthread> packers;
        for (int i = 0; i < 4; ++i) packers.emplace_back([] { door.wait_for(3); ++packed; });
        need(!they_spin(), "4 packers wait for a crate, and they keep the processor busy all the time. A packer who waits should sleep until the bell rings.");
        need(packed == 0, "No crate has arrived, but a packer who wanted 3 has already started.");
        door.arrive();
        door.arrive();
        std::this_thread::sleep_for(150ms);
        need(packed == 0, "Only 2 crates have arrived, but a packer who wanted 3 has already started. After every ring he must count again.");
        door.arrive();
    });
    need(packed == 4, "All 4 packers should have started.");
}
