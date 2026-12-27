#include <cstddef>
#include <memory>
#include <utility>

// A row of things that grows by itself.
template <class T>
class Shelf {
public:
    Shelf() = default;
    ~Shelf() {
        std::destroy_n(places_, size_);
        if (places_) std::allocator<T>{}.deallocate(places_, capacity_);
    }

    // If a copy throws here, no destructor runs, because this constructor never finished.
    Shelf(const Shelf& other)
        : places_(other.size_ ? std::allocator<T>{}.allocate(other.size_) : nullptr), capacity_(other.size_) {
        for (std::size_t i = 0; i < other.size_; ++i) put(other[i]);
    }
    Shelf(Shelf&& other) noexcept { swap(other); }
    Shelf& operator=(Shelf other) noexcept { // by value: the caller's copy or move happens before we change anything
        swap(other);
        return *this;
    }

    void push_back(const T& thing) { add(T(thing)); }
    void push_back(T&& thing) { add(std::move(thing)); }

    std::size_t size() const { return size_; }
    std::size_t capacity() const { return capacity_; }
    T& operator[](std::size_t i) { return places_[i]; }
    const T& operator[](std::size_t i) const { return places_[i]; }

private:
    explicit Shelf(std::size_t room)
        : places_(room ? std::allocator<T>{}.allocate(room) : nullptr), capacity_(room) {}

    // There is room for one more.
    template <class U>
    void put(U&& thing) {
        std::construct_at(places_ + size_, std::forward<U>(thing));
        ++size_;
    }

    void add(T&& thing) {
        if (size_ < capacity_) return put(std::move(thing));
        T item(std::move(thing)); // it may be one of our own, and they are about to move
        Shelf bigger(capacity_ ? capacity_ * 2 : 4);
        for (std::size_t i = 0; i < size_; ++i) bigger.put(std::move_if_noexcept(places_[i]));
        bigger.put(std::move(item));
        swap(bigger); // nothing after this line can fail
    }

    void swap(Shelf& other) noexcept {
        std::swap(places_, other.places_);
        std::swap(size_, other.size_);
        std::swap(capacity_, other.capacity_);
    }

    T* places_ = nullptr;
    std::size_t size_ = 0;
    std::size_t capacity_ = 0;
};
