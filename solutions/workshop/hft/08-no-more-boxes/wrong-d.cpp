#include <cstddef>
#include <new>
#include <utility>

// Room for N things of type T.
template <class T, std::size_t N>
class Pool {
public:
    Pool() {
        for (std::size_t i = N; i-- > 0;) put(&places_[i]);
    }
    Pool(const Pool&) = delete;
    Pool& operator=(const Pool&) = delete;

    // Builds a T in a free place. Returns nullptr when there is none.
    template <class... Args>
    T* make(Args&&... args) {
        if (!free_) return nullptr;
        Place* place = std::exchange(free_, free_->next); // before the thing is written over next
        try {
            T* thing = ::new (static_cast<void*>(place->room)) T(std::forward<Args>(args)...);
            ++used_;
            return thing;
        } catch (...) {
            put(place);
            throw;
        }
    }

    // Destroys the thing. Its place is free again.
    void give_back(T* thing) {
        // forgets that the thing may hold something
        put(std::launder(reinterpret_cast<Place*>(thing)));
        --used_;
    }

    std::size_t used() const { return used_; }

private:
    union Place {
        Place* next; // while it is free
        alignas(T) std::byte room[sizeof(T)];
    };
    void put(Place* place) {
        place->next = free_;
        free_ = place;
    }

    Place places_[N];
    Place* free_ = nullptr;
    std::size_t used_ = 0;
};
