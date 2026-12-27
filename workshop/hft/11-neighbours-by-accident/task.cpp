#include "bus.h"
#include <cstdint>

// What one worker counts. The workers sit on different cores.
struct Tally {
    Cell<std::uint64_t> letters;
    Cell<std::uint64_t> bytes;
};

// The numbers of a ring between one writer and one reader.
struct Desks {
    Cell<std::uint64_t> written;      // the writer writes it after every letter. The reader looks at it when it needs news
    Cell<std::uint64_t> taken;        // the reader writes it after every letter. The writer looks at it when it needs news
    Cell<std::uint64_t> last_written; // the last `written` that the reader saw. Only the reader uses it
    Cell<std::uint64_t> last_taken;   // the last `taken` that the writer saw. Only the writer uses it
};
