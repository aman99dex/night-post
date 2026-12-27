#include "bus.h"
#include <cstdint>

// What one worker counts. The workers sit on different cores.
struct alignas(64) Tally {
    Cell<std::uint64_t> letters;
    Cell<std::uint64_t> bytes;
};

// The numbers of a ring between one writer and one reader.
struct Desks {
    // the line of the writer
    alignas(64) Cell<std::uint64_t> written; // the reader looks at it when it needs news
    Cell<std::uint64_t> last_taken;          // the last `taken` that the writer saw

    // the line of the reader
    alignas(64) Cell<std::uint64_t> taken; // the writer looks at it when it needs news
    Cell<std::uint64_t> last_written;      // the last `written` that the reader saw
};
