// The packer asks again and again instead of sleeping.
#include "book.h"
#include <condition_variable>
#include <mutex>
#include <string>

// How many letters each town got. Many clerks (threads) use it at the same time.
class Ledger {
public:
    void add(const std::string& town, int letters) {
        std::lock_guard lock(mutex_);
        int old = book_.read(town);
        book_.write(town, old + letters);
    }
    int letters_for(const std::string& town) const {
        std::lock_guard lock(mutex_);
        return book_.read(town);
    }
    const Book& book() const { return book_; }

private:
    mutable std::mutex mutex_;
    Book book_;
};

// Crates arrive. The packers wait until enough of them are there.
class Arrivals {
public:
    void arrive() {
        {
            std::lock_guard lock(mutex_);
            ++crates_;
        }
        changed_.notify_all();
    }

    // Returns as soon as at least `wanted` crates have arrived.
    void wait_for(int wanted) {
        std::unique_lock lock(mutex_);
        while (crates_ < wanted) {
            lock.unlock();
            std::this_thread::yield();
            lock.lock();
        }
    }

private:
    std::mutex mutex_;
    std::condition_variable changed_;
    int crates_ = 0;
};
