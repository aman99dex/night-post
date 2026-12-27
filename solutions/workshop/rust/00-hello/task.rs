// The text for one label.
fn label(name: &str) -> String {
    let name = if name.is_empty() { "unknown" } else { name };
    format!("To: {name}")
}
