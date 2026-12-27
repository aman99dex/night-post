#include <cstddef>
#include <memory>
#include <new>
#include <type_traits>
#include <utility>

// One big piece of memory. Things are placed in it one after another and leave together.
class Arena {
public:
    explicit Arena(std::size_t bytes) : memory_(new std::byte[bytes]), bytes_(bytes) {}
    ~Arena() { reset(); }

    Arena(const Arena&) = delete;
    Arena& operator=(const Arena&) = delete;

    // Memory for `size` bytes at an address that can be divided by `align` (1, 2, 4, 8, ...).
    // Throws std::bad_alloc when there is not enough room left.
    void* allocate(std::size_t size, std::size_t align) {
        void* place = memory_.get() + used_;
        std::size_t left = bytes_ - used_;
        if (!std::align(align, size, place, left)) throw std::bad_alloc();
        used_ = bytes_ - left + size; // align has already taken the empty bytes from `left`
        return place;
    }

    // Builds a T inside the arena.
    template <class T, class... Args>
    T* make(Args&&... args) {
        if constexpr (std::is_trivially_destructible_v<T>) {
            return new (allocate(sizeof(T), alignof(T))) T(std::forward<Args>(args)...);
        } else {
            void* note = allocate(sizeof(Entry), alignof(Entry));
            void* place = allocate(sizeof(T), alignof(T));
            // Remembers the thing before it exists. What if its constructor throws?
            last_ = new (note) Entry{[](void* p) { static_cast<T*>(p)->~T(); }, place, last_};
            return new (place) T(std::forward<Args>(args)...);
        }
    }

    // Everything goes away, last one first. The memory can be used again.
    void reset() {
        while (last_) {
            Entry entry = *last_;
            last_ = entry.before;
            entry.destroy(entry.thing);
        }
        used_ = 0;
    }

private:
    struct Entry {
        void (*destroy)(void*);
        void* thing;
        Entry* before;
    };

    std::unique_ptr<std::byte[]> memory_;
    std::size_t bytes_;
    std::size_t used_ = 0;
    Entry* last_ = nullptr;
};
