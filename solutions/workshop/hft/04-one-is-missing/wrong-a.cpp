#include <algorithm>
#include <cstdint>
#include <map>
#include <optional>
#include <string>
#include <utility>
#include <vector>

// A few messages with rising numbers. `first` is the number of the first one.
// Without messages it is a heartbeat, and `first` is the number that comes next.
struct Packet {
    std::uint64_t first;
    std::vector<std::string> messages;
};

// Missing numbers, both ends included.
struct Hole {
    std::uint64_t first, last;
};

// Listens to line A and line B at the same time. The first message has number 1.
class Feed {
public:
    // The messages that can go on now, in order, each number exactly once.
    std::vector<std::string> on_packet(const Packet& packet) {
        if (packet.first < next_) return {}; // an old packet, but its end may be new
        std::uint64_t number = packet.first;
        for (const std::string& message : packet.messages) {
            if (number >= next_) waiting_.try_emplace(number, message);
            ++number;
        }
        end_ = std::max(end_, number);

        std::vector<std::string> ready;
        while (!waiting_.empty() && waiting_.begin()->first == next_) {
            ready.push_back(std::move(waiting_.begin()->second));
            waiting_.erase(waiting_.begin());
            ++next_;
        }
        return ready;
    }

    // The first hole in what we have seen so far, or nothing.
    std::optional<Hole> missing() const {
        if (next_ == end_) return std::nullopt;
        return Hole{next_, (waiting_.empty() ? end_ : waiting_.begin()->first) - 1};
    }

private:
    std::uint64_t next_ = 1; // the number that should come next
    std::uint64_t end_ = 1;  // all numbers below this one exist
    std::map<std::uint64_t, std::string> waiting_; // came too early
};
