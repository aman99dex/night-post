#include <cstddef>
#include <new>
#include <utility>

// Room for N things of type T.
template <class T, std::size_t N>
class Pool {
public:
    Pool() = default;
    Pool(const Pool&) = delete;
    Pool& operator=(const Pool&) = delete;

    // Builds a T in a free place. Returns nullptr when there is none.
    template <class... Args>
    T* make(Args&&... args) {
        if (used_ == N) return nullptr;
        T* thing = new T(std::forward<Args>(args)...);
        ++used_;
        return thing;
    }

    // Destroys the thing. Its place is free again.
    void give_back(T* thing) {
        delete thing;
        --used_;
    }

    std::size_t used() const { return used_; }

private:
    std::size_t used_ = 0;
};
