#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <string>
#include <utility>
#include <vector>

// A model of the memory rules of C++ for one thread that writes (0) and one that reads (1).
// Every variable remembers all values it ever had. A thread has a "view": for each variable the oldest value
// that it may still see. release and acquire hand the view on. Everything newer than the view may be seen,
// and a load picks one of these values. The check goes through all picks, one after another.
// You do not need to change this file.
namespace weak {

using View = std::array<std::size_t, 16>; // for each variable: the oldest value I may still see
inline void learn(View& mine, const View& other) {
    for (std::size_t i = 0; i < mine.size(); ++i) mine[i] = std::max(mine[i], other[i]);
}

struct Thread {
    View now{};      // what I may still see
    View heard{};    // what I have read, but not yet acquired
    View promised{}; // what was finished at my last release fence
};
inline std::array<Thread, 2> threads{};
inline std::size_t me = 0;
inline std::size_t variables = 0;
inline std::string trouble; // the first broken rule
inline long strongest = 0;  // how often seq_cst was used

// The picks of this run. The first pick is always the newest value.
struct Pick { std::size_t chosen, of; };
inline std::vector<Pick> picks;
inline std::size_t pick_at = 0;
inline std::vector<std::string> seen; // for messages

inline void complain(const char* what) {
    if (trouble.empty()) trouble = what;
}
inline std::size_t pick(std::size_t of) {
    if (pick_at == picks.size()) picks.push_back({0, of});
    return picks[pick_at++].chosen;
}
inline bool acquires(std::memory_order o) { return o == std::memory_order_acquire || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst; }
inline bool releases(std::memory_order o) { return o == std::memory_order_release || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst; }
inline std::size_t new_variable() {
    if (variables == View{}.size()) complain("The model has room for 16 variables. That is more than enough for one board.");
    return variables++ % View{}.size();
}

// Works like std::atomic_thread_fence.
inline void fence(std::memory_order order) {
    strongest += order == std::memory_order_seq_cst;
    if (order == std::memory_order_relaxed) complain("A fence with memory_order_relaxed does nothing.");
    if (acquires(order)) learn(threads[me].now, threads[me].heard);
    if (releases(order)) threads[me].promised = threads[me].now;
}

// Works like std::atomic.
template <class T>
class atomic {
public:
    atomic(T value = T{}) : id_(new_variable()), values_{{value, {}}} {}
    atomic(const atomic&) = delete;
    atomic& operator=(const atomic&) = delete;

    T load(std::memory_order order = std::memory_order_seq_cst) const {
        if (order == std::memory_order_release || order == std::memory_order_acq_rel) complain("A load cannot use this memory order. For a load there are relaxed, acquire and seq_cst.");
        strongest += order == std::memory_order_seq_cst;
        Thread& t = threads[me];
        const std::size_t newest = values_.size() - 1, oldest = t.now[id_];
        const std::size_t at = newest - (me == 0 ? 0 : pick(newest - oldest + 1));
        t.now[id_] = std::max(t.now[id_], at);
        learn(t.heard, values_[at].view);
        t.heard[id_] = std::max(t.heard[id_], at);
        if (acquires(order)) learn(t.now, values_[at].view);
        if (me == 1) seen.push_back(std::to_string(values_[at].value) + (at == newest ? "" : " (old, the newest is " + std::to_string(values_[newest].value) + ")"));
        return values_[at].value;
    }
    void store(T value, std::memory_order order = std::memory_order_seq_cst) {
        if (order == std::memory_order_acquire || order == std::memory_order_acq_rel) complain("A store cannot use this memory order. For a store there are relaxed, release and seq_cst.");
        if (me == 1) complain("The reader wrote to the board. Readers only read, otherwise they fight for the line with the writer and with each other.");
        strongest += order == std::memory_order_seq_cst;
        Thread& t = threads[me];
        t.now[id_] = values_.size();
        View view = releases(order) ? t.now : t.promised;
        view[id_] = values_.size();
        values_.push_back({value, view});
    }

private:
    struct Value {
        T value;
        View view; // what somebody learns who acquires it
    };
    std::size_t id_;
    std::vector<Value> values_;
};

// An ordinary variable.
template <class T>
class plain {
public:
    plain(T value = T{}) : id_(new_variable()), value_(value) {}
    plain(const plain&) = delete;
    plain& operator=(const plain&) = delete;

    T read() const {
        if (threads[me].now[id_] != writes_) complain("Point 1: a data race. The reader read an ordinary variable while the writer could write it.\nThe program has no meaning then, not even when the reader throws the copy away. Make the three numbers weak::atomic.");
        return value_;
    }
    void write(T value) {
        value_ = value;
        threads[me].now[id_] = ++writes_;
    }

private:
    std::size_t id_;
    std::size_t writes_ = 0;
    T value_;
};

} // namespace weak
