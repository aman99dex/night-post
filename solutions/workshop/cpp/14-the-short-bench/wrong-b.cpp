#include <condition_variable>
#include <cstddef>
#include <mutex>
#include <optional>
#include <queue>
#include <utility>

// Letters on their way from the writers to the carriers. The bench has only `room` places.
template <class T>
class Bench {
public:
    explicit Bench(std::size_t room) : room_(room) {}

    // Puts one thing on the bench. Waits while the bench is full.
    // False when the bench is closed: the thing was not accepted.
    bool push(T thing) {
        {
            std::unique_lock lock(mutex_);
            not_full_.wait(lock, [&] { return closed_ || things_.size() < room_; });
            if (closed_) return false;
            things_.push(std::move(thing));
        }
        not_empty_.notify_one();
        return true;
    }

    // Takes the oldest thing. Waits while the bench is empty.
    // Nothing when the bench is closed and also empty.
    std::optional<T> pop() {
        std::optional<T> thing;
        {
            std::unique_lock lock(mutex_);
            not_empty_.wait(lock, [&] { return closed_ || !things_.empty(); });
            if (things_.empty()) return std::nullopt;
            thing.emplace(std::move(things_.front()));
            things_.pop();
        }
        not_full_.notify_one();
        return thing;
    }

    // Nothing new after this. What is already on the bench is still given out.
    void close() {
        {
            std::lock_guard lock(mutex_);
            closed_ = true;
        }
        not_full_.notify_one();
        not_empty_.notify_one(); // one ring for a whole crowd
    }

private:
    std::size_t room_;
    std::mutex mutex_;
    std::condition_variable not_full_, not_empty_;
    std::queue<T> things_;
    bool closed_ = false;
};
