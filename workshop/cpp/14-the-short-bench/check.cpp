#include "task.cpp"
#include <atomic>
#include <chrono>
#include <cstdlib>
#include <ctime>
#include <future>
#include <iostream>
#include <memory>
#include <string>
#include <thread>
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
    in_time("One thread alone puts 3 things on a bench with room for 3 and takes them off again. It never comes back.", [] {
        Bench<int> bench(3);
        for (int i = 1; i <= 3; ++i) need(bench.push(i), "push on an open bench should return true.");
        for (int i = 1; i <= 3; ++i) need(bench.pop() == i, "The oldest thing should come first: 1, then 2, then 3.");
    });

    static Bench<int> bench(2);
    static std::atomic<int> pushed{0};
    in_time("A writer waits at a full bench. A carrier took something, but the writer sleeps on. Who should ring for him?", [] {
        std::jthread writer([] { for (int i = 1; i <= 4; ++i) { bench.push(i); ++pushed; } });
        std::this_thread::sleep_for(250ms);
        need(pushed <= 2, "The bench has room for 2, but it took " + std::to_string(pushed) + " things while nobody took one away. push should wait.");
        need(!they_spin(), "A writer waits at a full bench, and he keeps the processor busy all the time. Waiting should mean sleeping.");
        for (int i = 1; i <= 4; ++i) need(bench.pop() == i, "The numbers 1 to 4 should come out in this order.");
    });

    in_time("A carrier waits at an empty bench. A writer brought something, but the carrier sleeps on. Who should ring for him?", [] {
        static std::atomic<bool> came{false};
        std::jthread carrier([] {
            auto got = bench.pop();
            came = true;
            need(got.has_value(), "The bench was empty for a moment, and pop came back with nothing. The bench is not closed, so pop should wait for the next thing.");
            need(*got == 7, "The carrier should get the 7 that was put on the bench.");
        });
        std::this_thread::sleep_for(200ms);
        need(!came, "pop came back from an empty bench before anything was put on it.");
        bench.push(7);
    });

    in_time("The bench was closed with 2 things on it. After that, push or pop never comes back.", [] {
        Bench<std::string> last(5);
        last.push("one");
        last.push("two");
        last.close();
        need(!last.push("three"), "The bench is closed, but push still says true.");
        auto a = last.pop(), b = last.pop();
        need(a == "one" && b == "two", "The bench was closed with \"one\" and \"two\" on it. pop should still give them out, but they are lost.");
        need(!last.pop() && !last.pop(), "The bench is closed and empty, so pop should give nothing.");
        last.close(); // closing twice is harmless
    });

    in_time("4 carriers wait at an empty bench, and then it is closed. Some of them sleep on. close should wake all of them.", [] {
        Bench<int> quiet(1);
        std::vector<std::jthread> carriers;
        for (int i = 0; i < 4; ++i) carriers.emplace_back([&] { need(!quiet.pop(), "The bench was closed while it was empty, so pop should give nothing."); });
        need(!they_spin(), "4 carriers wait at an empty bench, and they keep the processor busy all the time. Waiting should mean sleeping.");
        quiet.close();
    });
    in_time("4 writers wait at a full bench, and then it is closed. Some of them sleep on. close should wake all of them.", [] {
        Bench<int> full(1);
        full.push(1);
        std::vector<std::jthread> writers;
        for (int i = 0; i < 4; ++i) writers.emplace_back([&] { need(!full.push(2), "A writer was waiting when the bench was closed. Its push should return false."); });
        std::this_thread::sleep_for(250ms);
        full.close();
        writers.clear();
        need(full.pop() == 1 && !full.pop(), "After closing a full bench, only the one accepted thing should come out.");
    });

    in_time("3 carriers wait, and one writer brings 3 things to a bench with a single place. After a while everybody sleeps. Did a ring wake somebody who could do nothing with it?", [] {
        for (int round = 0; round < 40; ++round) {
            Bench<int> narrow(1);
            std::vector<std::jthread> carriers;
            for (int i = 0; i < 3; ++i) carriers.emplace_back([&] { need(narrow.pop().has_value(), "A carrier got nothing from an open bench."); });
            std::this_thread::sleep_for(2ms); // now they sleep
            for (int i = 0; i < 3; ++i) narrow.push(i);
        }
    });

    in_time("4 writers and 4 carriers work on a bench with 3 places, and at some point everybody sleeps.", [] {
        constexpr int writers = 4, carriers = 4, each = 2000;
        Bench<std::unique_ptr<int>> busy(3); // these cannot be copied
        std::vector<std::atomic<int>> seen(writers * each);
        std::atomic<int> disorder{0};
        std::vector<std::jthread> carrying, writing;
        for (int c = 0; c < carriers; ++c) carrying.emplace_back([&] {
            int last[writers] = {-1, -1, -1, -1};
            while (auto thing = busy.pop()) {
                int n = **thing;
                ++seen[n];
                if (n % each <= last[n / each]) ++disorder;
                last[n / each] = n % each;
            }
        });
        for (int w = 0; w < writers; ++w) writing.emplace_back([&, w] {
            for (int i = 0; i < each; ++i) busy.push(std::make_unique<int>(w * each + i));
        });
        writing.clear(); // waits for all writers
        busy.close();
        carrying.clear();
        int lost = 0, twice = 0;
        for (auto& s : seen) {
            lost += s == 0;
            twice += s > 1;
        }
        need(lost == 0 && twice == 0, "8,000 things went over the bench. " + std::to_string(lost) + " were lost and " + std::to_string(twice) + " came out more than once.");
        need(disorder == 0, "A carrier got the things of one writer in the wrong order.");
    });
}
