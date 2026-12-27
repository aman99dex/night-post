#include "bus.h"
#include <cstdint>

struct alignas(64) Tally {
    Cell<std::uint64_t> letters;
    Cell<std::uint64_t> bytes;
};

// A line for every number. Nothing collides, but the struct is twice as big as it has to be.
struct Desks {
    alignas(64) Cell<std::uint64_t> written;
    alignas(64) Cell<std::uint64_t> taken;
    alignas(64) Cell<std::uint64_t> last_written;
    alignas(64) Cell<std::uint64_t> last_taken;
};
