#include <cstdint>
#include <optional>
#include <string>
#include <vector>

struct Packet {
    std::uint64_t first;
    std::vector<std::string> messages;
};

struct Hole {
    std::uint64_t first, last;
};

// Throws early packets away and asks for everything again. The messages that were already here are lost.
class Feed {
public:
    std::vector<std::string> on_packet(const Packet& packet) {
        std::vector<std::string> ready;
        std::uint64_t number = packet.first;
        for (const std::string& message : packet.messages) {
            if (number == next_) {
                ready.push_back(message);
                ++next_;
            }
            ++number;
        }
        if (number > end_) end_ = number;
        return ready;
    }

    std::optional<Hole> missing() const {
        if (next_ == end_) return std::nullopt;
        return Hole{next_, end_ - 1};
    }

private:
    std::uint64_t next_ = 1, end_ = 1;
};
