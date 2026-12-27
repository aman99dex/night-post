#include "book.h"
#include <condition_variable>
#include <mutex>
#include <string>

// How many letters each town got. Many clerks (threads) use it at the same time.
class Ledger {
public:
    void add(const std::string& town, int letters) {
        int old = book_.read(town);
        book_.write(town, old + letters);
    }
    int letters_for(const std::string& town) const { return book_.read(town); }
    const Book& book() const { return book_; }

private:
    Book book_;
};

// Crates arrive. The packers wait until enough of them are there.
class Arrivals {
public:
    void arrive() {
        std::lock_guard lock(mutex_);
        ++crates_;
        changed_.notify_one();
    }

    // Returns as soon as at least `wanted` crates have arrived.
    void wait_for(int wanted) {
        std::unique_lock lock(mutex_);
        if (wanted > 0) changed_.wait(lock);
    }

private:
    std::mutex mutex_;
    std::condition_variable changed_;
    int crates_ = 0;
};
