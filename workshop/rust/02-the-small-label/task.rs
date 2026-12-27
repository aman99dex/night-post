// The name in capital letters.
fn loud(name: &str) -> &str {
    let big = name.to_uppercase();
    &big
}

// The first `max` letters of the name.
fn short(name: &str, max: usize) -> &str {
    &name[..max]
}

// The part after the first comma, without spaces around it. No comma: the whole line.
fn street(line: &str) -> &str {
    let comma = line.find(',').unwrap();
    &line[comma..]
}

// The last `n` weights.
fn last(weights: &[u32], n: usize) -> &[u32] {
    &weights[weights.len() - n..]
}
