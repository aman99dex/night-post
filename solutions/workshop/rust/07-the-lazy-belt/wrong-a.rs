// Takes the whole belt into memory, then cuts it.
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

fn bundles<I: Iterator>(letters: I, size: usize) -> impl Iterator<Item = Vec<I::Item>> {
    let mut all: Vec<I::Item> = letters.collect();
    std::iter::from_fn(move || {
        let rest = all.split_off(size.min(all.len()));
        let bundle = std::mem::replace(&mut all, rest);
        if bundle.is_empty() { None } else { Some(bundle) }
    })
}
