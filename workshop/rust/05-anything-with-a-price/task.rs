trait Postage {
    fn grams(&self) -> u32;

    fn extra(&self) -> u32 {
        0
    }

    fn price(&self) -> u32 {
        20 + self.grams() / 10 + self.extra()
    }
}

struct Letter {
    pages: u32,
}

impl Postage for Letter {
    fn grams(&self) -> u32 {
        self.pages * 5
    }
}

struct Parcel {
    grams: u32,
    fragile: bool,
}

// The price of everything in the list.
fn total(items: &[Letter]) -> u32 {
    items.iter().map(|item| item.price()).sum()
}

// The same for a mixed list.
fn mixed_total(items: &[Letter]) -> u32 {
    items.iter().map(|item| item.price()).sum()
}

// The largest item of the list.
fn largest<T>(items: &[T]) -> Option<&T> {
    let mut best = items.first()?;
    for item in items {
        if item > best {
            best = item;
        }
    }
    Some(best)
}
