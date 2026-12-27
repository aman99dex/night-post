#include "bus.h"
#include <cstdint>

// 48 bytes of filling make 64, but the array may still start in the middle of a line.
struct Tally {
    Cell<std::uint64_t> letters;
    char gap[48];
    Cell<std::uint64_t> bytes;
};

struct Desks {
    alignas(64) Cell<std::uint64_t> written;
    Cell<std::uint64_t> last_taken;
    alignas(64) Cell<std::uint64_t> taken;
    Cell<std::uint64_t> last_written;
};
