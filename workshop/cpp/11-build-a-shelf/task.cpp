#include <cstddef>

// A row of things that grows by itself.
template <class T>
class Shelf {
public:
    Shelf() : places_(new T[4]), capacity_(4) {}
    ~Shelf() { delete[] places_; }

    void push_back(const T& thing) {
        if (size_ == capacity_) grow();
        places_[size_] = thing;
        ++size_;
    }

    std::size_t size() const { return size_; }
    std::size_t capacity() const { return capacity_; }
    T& operator[](std::size_t i) { return places_[i]; }
    const T& operator[](std::size_t i) const { return places_[i]; }

private:
    void grow() {
        T* bigger = new T[capacity_ * 2];
        for (std::size_t i = 0; i < size_; ++i) bigger[i] = places_[i];
        delete[] places_;
        places_ = bigger;
        capacity_ *= 2;
    }

    T* places_;
    std::size_t size_ = 0;
    std::size_t capacity_;
};
