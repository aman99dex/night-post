#pragma once
#include <map>

// The locksmith knows every key by its number. You do not need to change this file.
struct Locksmith {
    // Cuts a new key for a door and returns the number of the key. Never 0.
    static int cut(int door) {
        doors[++last] = door;
        return last;
    }
    // The door that a key opens, or 0 when that key was melted.
    static int door_of(int key) {
        auto it = doors.find(key);
        return it == doors.end() ? 0 : it->second;
    }
    // Melts a key. Every key must be melted exactly once. Number 0 means "no key" and is ignored.
    static void melt(int key) {
        if (key != 0 && doors.erase(key) == 0) ++melted_twice;
    }

    static inline std::map<int, int> doors;
    static inline int last = 0;
    static inline int melted_twice = 0;
};
