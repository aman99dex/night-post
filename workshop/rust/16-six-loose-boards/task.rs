use std::mem::MaybeUninit;

// A shelf with a fixed number of places.
// Places 0..used hold a value. The places after them are empty memory.
struct Shelf<T> {
    places: *mut T,
    room: usize,
    used: usize,
}

unsafe impl<T> Send for Shelf<T> {}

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
        unsafe { self.places.add(self.used).write(item) };
        self.used += 1;
        Ok(())
    }

    fn pop(&mut self) -> Option<T> {
        if self.used == 0 {
            return None;
        }
        self.used -= 1;
        Some(unsafe { self.places.add(self.used).read() })
    }

    fn get<'a>(&self, at: usize) -> Option<&'a T> {
        if at > self.used {
            return None;
        }
        Some(unsafe { &*self.places.add(at) })
    }

    fn get_mut(&self, at: usize) -> Option<&mut T> {
        if at >= self.used {
            return None;
        }
        Some(unsafe { &mut *self.places.add(at) })
    }

    // Drops everything on the shelf.
    fn clear(&mut self) {
        for at in 0..self.used {
            unsafe { std::ptr::drop_in_place(self.places.add(at)) };
        }
        self.used = 0;
    }
}

impl<T> Drop for Shelf<T> {
    fn drop(&mut self) {
        // Gives the memory back, in the same shape in which `new` got it.
        let memory = std::ptr::slice_from_raw_parts_mut(self.places.cast::<MaybeUninit<T>>(), self.room);
        drop(unsafe { Box::from_raw(memory) });
    }
}
