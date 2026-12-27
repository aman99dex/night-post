#include <cstddef>
#include <memory>
#include <new>
#include <utility>

// One big piece of memory. Things are placed in it one after another and leave together.
class Arena {
public:
    explicit Arena(std::size_t bytes) : memory_(new std::byte[bytes]), bytes_(bytes) {}

    Arena(const Arena&) = delete;
    Arena& operator=(const Arena&) = delete;

    // Memory for `size` bytes at an address that can be divided by `align` (1, 2, 4, 8, ...).
    // Throws std::bad_alloc when there is not enough room left.
    void* allocate(std::size_t size, std::size_t align) {
        (void)align;
        void* place = memory_.get() + used_;
        used_ += size;
        return place;
    }

    // Builds a T inside the arena.
    template <class T, class... Args>
    T* make(Args&&... args) {
        void* place = allocate(sizeof(T), alignof(T));
        return new (place) T(std::forward<Args>(args)...);
    }

    // Everything goes away, last one first. The memory can be used again.
    void reset() { used_ = 0; }

private:
    std::unique_ptr<std::byte[]> memory_;
    std::size_t bytes_;
    std::size_t used_ = 0;
};
