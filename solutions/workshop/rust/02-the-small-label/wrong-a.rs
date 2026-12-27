// Never cuts a letter in half, but still counts bytes.
// The name in capital letters.
fn loud(name: &str) -> String {
    name.to_uppercase()
}

// The first `max` letters of the name.
fn short(name: &str, max: usize) -> &str {
    let mut end = max.min(name.len());
    while !name.is_char_boundary(end) {
        end -= 1;
    }
    &name[..end]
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
