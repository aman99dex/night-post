#include "bus.h"
#include <cstdint>

struct alignas(64) Tally {
    Cell<std::uint64_t> letters;
    Cell<std::uint64_t> bytes;
};

// Grouped by name and not by who writes.
struct Desks {
    alignas(64) Cell<std::uint64_t> written;
    Cell<std::uint64_t> last_written;
    alignas(64) Cell<std::uint64_t> taken;
    Cell<std::uint64_t> last_taken;
};
