#pragma once
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <new>

// Replaces the normal `new` and `delete` of the whole program and counts the requests.
// You do not need to change this file.
// volatile, because g++ may assume that `new` changes no other variable, and would remember an old count.
inline volatile long requests = 0;

[[gnu::noinline]] void* operator new(std::size_t size) {
    requests = requests + 1;
    if (void* place = std::malloc(size ? size : 1)) return place;
    throw std::bad_alloc();
}
[[gnu::noinline]] void operator delete(void* place) noexcept { std::free(place); }
void operator delete(void* place, std::size_t) noexcept { operator delete(place); }

// The same for types that want a stricter address, such as alignas(64). The real address is kept right before the place.
[[gnu::noinline]] void* operator new(std::size_t size, std::align_val_t align) {
    requests = requests + 1;
    const std::size_t to = static_cast<std::size_t>(align), more = to + sizeof(void*);
    void* all = std::malloc(size + more);
    if (!all) throw std::bad_alloc();
    void** place = reinterpret_cast<void**>((reinterpret_cast<std::uintptr_t>(all) + more) / to * to);
    place[-1] = all;
    return place;
}
[[gnu::noinline]] void operator delete(void* place, std::align_val_t) noexcept {
    if (place) std::free(static_cast<void**>(place)[-1]);
}
void operator delete(void* place, std::size_t, std::align_val_t align) noexcept { operator delete(place, align); }
