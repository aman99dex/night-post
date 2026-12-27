#include "task.cpp"
#include <cstdlib>
#include <iostream>
#include <type_traits>

void need(bool ok, const std::string& say) {
    if (ok) return;
    std::cout << say << std::endl;
    std::_Exit(1);
}
void ledger(const std::string& when) {
    need(Locksmith::melted_twice == 0, when + ": the same key was melted twice. Two objects believed that they own it.");
    need(Locksmith::doors.empty(), when + ": " + std::to_string(Locksmith::doors.size()) + " keys were never melted.");
}

int main() {
    // copy
    {
        Key a(7);
        Key b(a);
        need(b.number() != 0 && b.door() == 7, "Key b(a): the copy should open door 7 as well.");
    }
    ledger("After copying a key");
    {
        Key a(7);
        Key b(a);
        need(a.number() != b.number(), "Key b(a): both objects have the same key number. The copy needs a key of its own.");
        Key c(3);
        c = a;
        need(c.door() == 7 && a.door() == 7, "After c = a both keys should open door 7.");
        need(c.number() != a.number(), "After c = a both objects have the same key number.");
        need(Locksmith::doors.size() == 3, "After c = a the old key of c should be melted.");
        const Key& same = c;
        c = same;
        need(c.door() == 7, "After c = c the key opens nothing any more. It was melted before it was copied.");
    }
    ledger("After assigning keys");

    // move
    {
        Key a(5);
        int number = a.number(), cut = Locksmith::last;
        Key b(std::move(a));
        need(Locksmith::last == cut, "Key b(std::move(a)) cut a new key. A move should take the old one.");
        need(b.number() == number, "Key b(std::move(a)) should take over the number of a.");
    }
    ledger("After moving a key");
    {
        Key a(5), b(6);
        int number = a.number(), cut = Locksmith::last;
        b = std::move(a);
        need(Locksmith::last == cut, "b = std::move(a) cut a new key. A move should take the old one.");
        need(b.number() == number && b.door() == 5, "b = std::move(a) should take over the key of a.");
        Key& same = b;
        b = std::move(same);
        need(b.number() == 0 || b.door() == 5, "After b = std::move(b) the object holds the number of a key that was melted.");
    }
    ledger("After moving a key onto another");
    {
        std::vector<Key> board;
        for (int door = 1; door <= 9; ++door) board.emplace_back(door);
        int extra = Locksmith::last;
        board.reserve(board.capacity() + 1); // the vector moves to a bigger place
        extra = Locksmith::last - extra;
        need(extra == 0, "A std::vector with 9 keys grew and cut " + std::to_string(extra) + " new keys. It only moves things that promise not to throw. Mark both moves of Key as noexcept.");
        need(std::is_nothrow_move_assignable_v<Key>, "The move assignment of Key should be noexcept too.");
    }
    ledger("After a vector of keys grew");

    // the ring
    {
        KeyRing ring(1, 2, "Bram");
        ring.notes.push_back("the back door sticks");
        KeyRing copy(ring);
        need(copy.owner == "Bram" && copy.front.door() == 1 && copy.back.door() == 2, "A copy of a KeyRing should have the same owner and keys for the same doors.");
        need(copy.notes == ring.notes, "A copy of a KeyRing lost its notes. The copy constructor written by hand forgot them.");
        int cut = Locksmith::last;
        KeyRing taken(std::move(ring));
        need(Locksmith::last == cut, "Moving a KeyRing cut " + std::to_string(Locksmith::last - cut) + " new keys. A destructor or copy constructor written by hand switches the automatic move off.");
        need(taken.notes.size() == 1 && taken.owner == "Bram", "A moved KeyRing should keep its owner and notes.");
    }
    ledger("After using key rings");
}
