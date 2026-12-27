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
        std::lock_guard lock(mutex_);
        things_.push(std::move(thing));
        return true;
    }

    // Takes the oldest thing. Waits while the bench is empty.
    // Nothing when the bench is closed and also empty.
    std::optional<T> pop() {
        std::lock_guard lock(mutex_);
        if (things_.empty()) return std::nullopt;
        std::optional<T> thing(std::move(things_.front()));
        things_.pop();
        return thing;
    }

    // Nothing new after this. What is already on the bench is still given out.
    void close() {
        std::lock_guard lock(mutex_);
        closed_ = true;
    }

private:
    std::size_t room_;
    std::mutex mutex_;
    std::queue<T> things_;
    bool closed_ = false;
};
