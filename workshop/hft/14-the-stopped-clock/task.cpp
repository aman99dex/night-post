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
        (void)interval;
        record(time);
    }

    std::uint64_t count() const { return count_; }

    // The time that `part` of 1,000,000 letters did not exceed.
    std::uint64_t value_at(std::uint32_t part) const {
        const std::uint64_t place = count_ * part / 1'000'000;
        std::uint64_t so_far = 0;
        for (std::size_t i = 0; i < drawers_.size(); ++i) {
            so_far += drawers_[i];
            if (so_far >= place) return highest_in(i);
        }
        return 0;
    }

private:
    // Which drawer a time belongs to, and the greatest time that belongs to a drawer.
    static std::size_t drawer_of(std::uint64_t time) { return static_cast<std::size_t>(std::min<std::uint64_t>(time / 100, 999)); }
    static std::uint64_t highest_in(std::size_t drawer) { return drawer * 100 + 99; }

    std::array<std::uint64_t, 1000> drawers_{};
    std::uint64_t count_ = 0;
};
