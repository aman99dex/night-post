// The name in capital letters.
fn loud(name: &str) -> String {
    name.to_uppercase()
}

// The first `max` letters of the name.
fn short(name: &str, max: usize) -> &str {
    match name.char_indices().nth(max) {
        Some((at, _)) => &name[..at],
        None => name,
    }
}

// The part after the first comma, without spaces around it. No comma: the whole line.
fn street(line: &str) -> &str {
    match line.split_once(',') {
        Some((_, rest)) => rest.trim(),
        None => line.trim(),
    }
}

// The last `n` weights.
fn last(weights: &[u32], n: usize) -> &[u32] {
    &weights[weights.len().saturating_sub(n)..]
}
