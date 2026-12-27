#include <algorithm>
#include <array>
#include <bit>
#include <cstddef>
#include <cstdint>

// Counts how often each time was measured. Times are in nanoseconds.
class Histogram {
public:
    void record(std::uint64_t time) {
        ++drawers_[drawer_of(time)];
        ++count_;
    }

    // One letter should leave every `interval`. A slow one hides the letters that could not leave.
    void record_on_schedule(std::uint64_t time, std::uint64_t interval) {
        record(time);
        if (interval == 0) return;
        while (time > interval) { // the last entry can be smaller than the interval
            time -= interval;
            record(time);
        }
    }

    std::uint64_t count() const { return count_; }

    // The time that `part` of 1,000,000 letters did not exceed.
    std::uint64_t value_at(std::uint32_t part) const {
        const std::uint64_t place = std::max<std::uint64_t>(1, (count_ * part + 999'999) / 1'000'000);
        std::uint64_t so_far = 0;
        for (std::size_t i = 0; i < drawers_.size(); ++i) {
            so_far += drawers_[i];
            if (so_far >= place) return highest_in(i);
        }
        return 0;
    }

private:
    // The first 6 bits of a time decide about its drawer. So each doubling has 32 drawers.
    static std::size_t drawer_of(std::uint64_t time) {
        const int shift = std::max(0, static_cast<int>(std::bit_width(time)) - 6);
        return static_cast<std::size_t>(shift) * 32 + static_cast<std::size_t>(time >> shift);
    }
    static std::uint64_t highest_in(std::size_t drawer) {
        if (drawer < 64) return drawer;
        const std::uint64_t top = drawer % 32 + 32;
        return ((top + 1) << (drawer / 32 - 1)) - 1; // for the last drawer this becomes 0 - 1, the largest number
    }

    std::array<std::uint64_t, 60 * 32> drawers_{};
    std::uint64_t count_ = 0;
};
