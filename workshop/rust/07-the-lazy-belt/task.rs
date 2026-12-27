struct Letter {
    grams: u32,
    stamped: bool,
}

fn stamp_all(letters: &mut [Letter]) {
    letters.iter_mut().map(|letter| letter.stamped = true);
}

// The first weight above the limit.
fn first_heavy(weights: impl Iterator<Item = u32>, limit: u32) -> Option<u32> {
    let all: Vec<u32> = weights.collect();
    all.into_iter().filter(|&grams| grams > limit).next()
}

// Bundles of `size` items each, made from any other iterator.
struct Bundles<I> {
    letters: I,
    size: usize,
}

impl<I: Iterator> Iterator for Bundles<I> {
    type Item = Vec<I::Item>;

    fn next(&mut self) -> Option<Vec<I::Item>> {
        Some(self.letters.by_ref().take(self.size).collect())
    }
}

fn bundles<I: Iterator>(letters: I, size: usize) -> Bundles<I> {
    Bundles { letters, size }
}
