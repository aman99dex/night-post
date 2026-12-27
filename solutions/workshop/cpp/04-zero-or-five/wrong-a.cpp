#include "locksmith.h"
#include <string>
#include <utility>
#include <vector>

// One key from the locksmith. This class is responsible for melting it.
class Key {
public:
    explicit Key(int door) : number_(Locksmith::cut(door)) {}
    ~Key() { Locksmith::melt(number_); }

    Key(const Key& other) : number_(Locksmith::cut(other.door())) {}
    Key(Key&& other) noexcept : number_(other.number_) {} // the other still believes it owns the key
    Key& operator=(const Key& other) {
        Key fresh(other);
        std::swap(number_, fresh.number_); // fresh takes our old key with it
        return *this;
    }
    Key& operator=(Key&& other) noexcept {
        Key taken(std::move(other));
        std::swap(number_, taken.number_);
        return *this;
    }

    int number() const { return number_; }
    int door() const { return Locksmith::door_of(number_); }

private:
    int number_;
};

// Two keys, an owner and some notes. All members look after themselves.
struct KeyRing {
    Key front;
    Key back;
    std::string owner;
    std::vector<std::string> notes;

    KeyRing(int front_door, int back_door, std::string owner)
        : front(front_door), back(back_door), owner(std::move(owner)) {}
};
