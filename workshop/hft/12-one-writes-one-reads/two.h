#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <functional>
#include <string>
#include <utility>

// Stand-ins for std::atomic and for a plain variable, for two threads: 0 writes, 1 reads.
// They follow the rules of the C++ standard, not the habits of one processor: each thread has a list
// of how much it knows about the work of the other, and only release and acquire pass this list on.
// You do not need to change this file.
namespace two {

using Known = std::array<long, 2>;

inline int me = 0;                         // which thread works now
inline std::array<Known, 2> known{{{1, 0}, {0, 1}}};
inline std::string trouble;                // the first thing that went wrong
inline long strongest = 0;                 // how often seq_cst was used
inline std::array<long, 2> questions{};    // how often a thread looked at a number that the other one writes
inline long letters_read = 0;               // how often a plain variable was read
inline std::function<void()> meanwhile;    // the other thread, which comes in right after a load

inline void complain(const char* what) {
    if (trouble.empty()) trouble = what;
}
inline void learn(Known& mine, const Known& other) {
    for (std::size_t i = 0; i < 2; ++i) mine[i] = std::max(mine[i], other[i]);
}
inline bool acquires(std::memory_order o) { return o == std::memory_order_acquire || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst; }
inline bool releases(std::memory_order o) { return o == std::memory_order_release || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst; }

// Use it like std::atomic.
template <class T>
class atomic {
public:
    atomic(T value = T{}) : value_(value) {}
    atomic(const atomic&) = delete;
    atomic& operator=(const atomic&) = delete;

    T load(std::memory_order order = std::memory_order_seq_cst) const {
        if (order == std::memory_order_release || order == std::memory_order_acq_rel) complain("A load cannot use this memory order. For a load there are relaxed, acquire and seq_cst.");
        strongest += order == std::memory_order_seq_cst;
        questions[index()] += writer_ != me;
        if (acquires(order)) learn(known[index()], message_);
        T seen = value_;
        if (meanwhile) std::exchange(meanwhile, nullptr)();
        return seen;
    }
    void store(T value, std::memory_order order = std::memory_order_seq_cst) {
        if (order == std::memory_order_acquire || order == std::memory_order_acq_rel) complain("A store cannot use this memory order. For a store there are relaxed, release and seq_cst.");
        if (writer_ >= 0 && writer_ != me) complain("Both threads write the same counter. Each counter should have one thread that writes it.");
        strongest += order == std::memory_order_seq_cst;
        value_ = value;
        writer_ = me;
        message_ = releases(order) ? known[index()] : Known{};
        ++known[index()][index()]; // what I do from now on is news
    }

private:
    static std::size_t index() { return static_cast<std::size_t>(me); }
    T value_;
    int writer_ = -1;
    Known message_{}; // what a reader learns when it acquires
};

// A plain variable. It complains when both threads use it and nothing says who comes first.
template <class T>
class plain {
public:
    void write(T value) {
        const auto i = static_cast<std::size_t>(me), other = 1 - i;
        if (read_[other] > known[i][other]) complain("The writer put a new letter on a place, and nothing promises that the reader had finished with the old one.\nWhich store of the reader says \"I am done with it\", and which load of the writer hears it?");
        value_ = std::move(value);
        written_[i] = known[i][i];
    }
    T read() const {
        const auto i = static_cast<std::size_t>(me), other = 1 - i;
        if (written_[other] > known[i][other]) complain("The reader took a letter, and nothing promises that the writer had finished it.\nWhich store of the writer says \"it is ready\", and which load of the reader hears it?");
        read_[i] = known[i][i];
        ++letters_read;
        return value_;
    }

private:
    T value_{};
    Known written_{};
    mutable Known read_{};
};

// Lets one thread do something.
template <class Job>
auto as(int who, Job job) {
    struct Back {
        int who;
        ~Back() { me = who; }
    } back{std::exchange(me, who)};
    return job();
}

} // namespace two
