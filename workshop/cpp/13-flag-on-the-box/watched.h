#pragma once
#include <algorithm>
#include <array>
#include <atomic>
#include <functional>
#include <string>
#include <utility>

// Stand-ins for std::atomic and for plain variables that write down who can know what.
// They follow the rules of the C++ standard, not the habits of one processor.
// ThreadSanitizer, a tool you will meet at work, does the same with real threads.
// You do not need to change this file.
namespace watched {

using Clock = std::array<int, 4>; // for each clerk: how far do we know their work?

inline int me = 0;                    // which clerk is working now
inline std::array<Clock, 4> known{};  // what each clerk knows
inline std::string trouble;           // the first thing that went wrong
inline int strongest = 0;             // how often memory_order_seq_cst was used
inline std::function<void()> meanwhile; // somebody who comes in right after a load

inline void complain(const std::string& what) {
    if (trouble.empty()) trouble = what;
}
inline void learn(Clock& mine, const Clock& other) {
    for (std::size_t i = 0; i < mine.size(); ++i) mine[i] = std::max(mine[i], other[i]);
}
inline bool acquires(std::memory_order o) {
    return o == std::memory_order_acquire || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst;
}
inline bool releases(std::memory_order o) {
    return o == std::memory_order_release || o == std::memory_order_acq_rel || o == std::memory_order_seq_cst;
}

// Use it like std::atomic.
template <class T>
class atomic {
public:
    atomic(T value = T{}) : value_(value) {}
    atomic(const atomic&) = delete;
    atomic& operator=(const atomic&) = delete;

    T load(std::memory_order order = std::memory_order_seq_cst) const {
        if (order == std::memory_order_release || order == std::memory_order_acq_rel) complain("A load cannot use this memory order. For a load there are relaxed, acquire and seq_cst.");
        see(order);
        T seen = value_;
        if (meanwhile) std::exchange(meanwhile, nullptr)();
        return seen;
    }
    void store(T value, std::memory_order order = std::memory_order_seq_cst) {
        if (order == std::memory_order_acquire || order == std::memory_order_acq_rel) complain("A store cannot use this memory order. For a store there are relaxed, release and seq_cst.");
        if (order == std::memory_order_seq_cst) ++strongest;
        message_ = {};
        value_ = value;
        tell(order);
    }
    T exchange(T value, std::memory_order order = std::memory_order_seq_cst) {
        see(order);
        T old = std::exchange(value_, value);
        tell(order);
        return old;
    }
    T fetch_add(T by, std::memory_order order = std::memory_order_seq_cst) {
        return exchange(static_cast<T>(value_ + by), order);
    }
    T fetch_sub(T by, std::memory_order order = std::memory_order_seq_cst) {
        return exchange(static_cast<T>(value_ - by), order);
    }
    bool compare_exchange_strong(T& expected, T wanted, std::memory_order good, std::memory_order bad) {
        if (value_ == expected) {
            exchange(wanted, good);
            return true;
        }
        see(bad);
        expected = value_;
        return false;
    }
    bool compare_exchange_strong(T& expected, T wanted, std::memory_order order = std::memory_order_seq_cst) {
        auto bad = order == std::memory_order_acq_rel ? std::memory_order_acquire : order == std::memory_order_release ? std::memory_order_relaxed : order;
        return compare_exchange_strong(expected, wanted, order, bad);
    }
    bool compare_exchange_weak(T& expected, T wanted, std::memory_order good, std::memory_order bad) {
        return compare_exchange_strong(expected, wanted, good, bad);
    }
    bool compare_exchange_weak(T& expected, T wanted, std::memory_order order = std::memory_order_seq_cst) {
        return compare_exchange_strong(expected, wanted, order);
    }

private:
    void see(std::memory_order order) const {
        if (order == std::memory_order_seq_cst) ++strongest;
        if (acquires(order)) learn(known[me], message_);
    }
    void tell(std::memory_order order) {
        if (releases(order)) learn(message_, known[me]);
        ++known[me][me]; // what I do from now on is news
    }
    T value_;
    Clock message_{}; // what a reader learns when it acquires
};

// A plain variable. It complains when two clerks use it and nothing says who comes first.
template <class T>
class plain {
public:
    void write(T value) {
        if (writer_ >= 0 && known[me][writer_] < written_) complain("Two clerks wrote on the same card, and nothing says who comes first.");
        for (int other = 0; other < 4; ++other) {
            if (other != me && read_[other] > known[me][other]) complain("A clerk wrote on a card that another clerk may still be reading.");
        }
        value_ = value;
        writer_ = me;
        written_ = known[me][me];
    }
    T read() const {
        if (writer_ >= 0 && known[me][writer_] < written_) complain("A clerk read a card without being sure that the writing on it was finished.");
        read_[me] = known[me][me];
        return value_;
    }

private:
    T value_{};
    int writer_ = -1, written_ = 0;
    mutable Clock read_{};
};

// Lets one clerk do something. All of it happens on one real thread, so nothing depends on luck.
template <class Job>
auto as_clerk(int who, Job job) {
    int before = std::exchange(me, who);
    struct Back {
        int who;
        ~Back() { me = who; }
    } back{before};
    return job();
}

inline void fresh_start() {
    known = {};
    for (int i = 0; i < 4; ++i) known[i][i] = 1;
    trouble.clear();
    strongest = 0;
    meanwhile = nullptr;
}

} // namespace watched
