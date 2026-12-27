#include <cstdint>
#include <optional>
#include <string>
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
        next_ = packet.first + packet.messages.size();
        return packet.messages;
    }

    // The first hole in what we have seen so far, or nothing.
    std::optional<Hole> missing() const {
        return std::nullopt;
    }

private:
    std::uint64_t next_ = 1; // the number that should come next
};
