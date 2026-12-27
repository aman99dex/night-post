// The lifetime in get is still free.
use std::mem::MaybeUninit;

// A shelf with a fixed number of places.
// Places 0..used hold a value. The places after them are empty memory.
struct Shelf<T> {
    places: *mut T,
    room: usize,
    used: usize,
}

// SAFETY: the shelf is the only owner of its memory and its items. If the items may move, so may the shelf.
unsafe impl<T: Send> Send for Shelf<T> {}

impl<T> Shelf<T> {
    fn new(room: usize) -> Shelf<T> {
        let memory: Box<[MaybeUninit<T>]> = Box::new_uninit_slice(room);
        Shelf { places: Box::into_raw(memory).cast::<T>(), room, used: 0 }
    }

    fn len(&self) -> usize {
        self.used
    }

    // Gives the item back when the shelf is full.
    fn push(&mut self, item: T) -> Result<(), T> {
        if self.used == self.room {
            return Err(item);
        }
        // SAFETY: used < room, so the place exists, and it is empty.
        unsafe { self.places.add(self.used).write(item) };
        self.used += 1;
        Ok(())
    }

    fn pop(&mut self) -> Option<T> {
        if self.used == 0 {
            return None;
        }
        self.used -= 1;
        // SAFETY: the last used place holds a value. It counts as empty from now on, so nobody reads it again.
        Some(unsafe { self.places.add(self.used).read() })
    }

    fn get<'a>(&self, at: usize) -> Option<&'a T> {
        if at >= self.used {
            return None;
        }
        // SAFETY: the place holds a value, and the shelf stays borrowed as long as the answer lives.
        Some(unsafe { &*self.places.add(at) })
    }

    fn get_mut(&mut self, at: usize) -> Option<&mut T> {
        if at >= self.used {
            return None;
        }
        // SAFETY: the place holds a value, and &mut self means that nobody else can reach it.
        Some(unsafe { &mut *self.places.add(at) })
    }

    // Drops everything on the shelf.
    fn clear(&mut self) {
        let used = std::mem::take(&mut self.used); // if a drop panics, the rest leaks, and nothing is dropped twice
        for at in 0..used {
            // SAFETY: places 0..used held values, and the shelf has already forgotten them.
            unsafe { std::ptr::drop_in_place(self.places.add(at)) };
        }
    }
}

impl<T> Drop for Shelf<T> {
    fn drop(&mut self) {
        self.clear();
        // Gives the memory back, in the same shape in which `new` got it.
        let memory = std::ptr::slice_from_raw_parts_mut(self.places.cast::<MaybeUninit<T>>(), self.room);
        // SAFETY: the pointer and the length come from Box::into_raw in `new`, and this runs only once.
        drop(unsafe { Box::from_raw(memory) });
    }
}
