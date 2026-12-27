#pragma once
#include <atomic>
#include <chrono>
#include <map>
#include <mutex>
#include <string>
#include <thread>

// The big book of the office. Writing in it takes a moment.
// (The check makes it fast for one busy hour, because some mistakes only show when there is no pause.)
// It notices when somebody writes while another clerk is at the book.
// You do not need to change this file.
class Book {
public:
    int read(const std::string& town) const {
        ++readers_;
        if (writers_ > 0) clash_ = true;
        pause();
        int letters;
        {
            std::lock_guard lock(inside_);
            auto it = pages_.find(town);
            letters = it == pages_.end() ? 0 : it->second;
        }
        if (writers_ > 0) clash_ = true;
        --readers_;
        return letters;
    }
    void write(const std::string& town, int letters) {
        if (++writers_ > 1 || readers_ > 0) clash_ = true;
        pause();
        {
            std::lock_guard lock(inside_);
            pages_[town] = letters;
        }
        if (writers_ > 1 || readers_ > 0) clash_ = true;
        --writers_;
    }
    bool clash() const { return clash_; }

    static inline std::atomic<bool> slow{true};

private:
    static void pause() { if (slow) std::this_thread::sleep_for(std::chrono::milliseconds(1)); }

    std::map<std::string, int> pages_;
    mutable std::mutex inside_; // keeps the map itself in one piece, so that a clash is counted and does not crash
    mutable std::atomic<int> readers_{0}, writers_{0};
    mutable std::atomic<bool> clash_{false};
};
