#include "bus.h"
#include <cstdint>

struct alignas(64) Tally {
    Cell<std::uint64_t> letters;
    Cell<std::uint64_t> bytes;
};

// The struct starts at a new line, but inside everybody still sits together.
struct alignas(64) Desks {
    Cell<std::uint64_t> written;
    Cell<std::uint64_t> taken;
    Cell<std::uint64_t> last_written;
    Cell<std::uint64_t> last_taken;
};
