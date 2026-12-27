#include <cstddef>
#include <new>
#include <utility>

// Looks for a free place from the start each time. No new memory, but the coldest place comes first and make gets slower.
template <class T, std::size_t N>
class Pool {
public:
    Pool() = default;
    Pool(const Pool&) = delete;
    Pool& operator=(const Pool&) = delete;

    template <class... Args>
    T* make(Args&&... args) {
        for (std::size_t i = 0; i < N; ++i) {
            if (taken_[i]) continue;
            T* thing = ::new (static_cast<void*>(room_ + i * sizeof(T))) T(std::forward<Args>(args)...);
            taken_[i] = true;
            ++used_;
            return thing;
        }
        return nullptr;
    }
    void give_back(T* thing) {
        thing->~T();
        taken_[static_cast<std::size_t>(reinterpret_cast<std::byte*>(thing) - room_) / sizeof(T)] = false;
        --used_;
    }
    std::size_t used() const { return used_; }

private:
    alignas(T) std::byte room_[N * sizeof(T)];
    bool taken_[N] = {};
    std::size_t used_ = 0;
};
