// Loses the last bundle when it is not full.
struct Letter {
    grams: u32,
    stamped: bool,
}

fn stamp_all(letters: &mut [Letter]) {
    for letter in letters {
        letter.stamped = true;
    }
}

// The first weight above the limit.
fn first_heavy(mut weights: impl Iterator<Item = u32>, limit: u32) -> Option<u32> {
    weights.find(|&grams| grams > limit)
}

// Bundles of `size` items each, made from any other iterator.
struct Bundles<I> {
    letters: I,
    size: usize,
}

impl<I: Iterator> Iterator for Bundles<I> {
    type Item = Vec<I::Item>;

    fn next(&mut self) -> Option<Vec<I::Item>> {
        let bundle: Vec<_> = self.letters.by_ref().take(self.size).collect();
        if bundle.len() < self.size { None } else { Some(bundle) }
    }
}

fn bundles<I: Iterator>(letters: I, size: usize) -> Bundles<I> {
    Bundles { letters, size }
}
