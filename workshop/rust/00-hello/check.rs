include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_name_is_on_the_label() {
        assert_eq!(label("Bram"), "To: Bram", "the label for Bram is wrong");
        assert_eq!(label("Isolde Fenn"), "To: Isolde Fenn", "the label for Isolde Fenn is wrong");
    }

    #[test]
    fn an_empty_name_is_unknown() {
        assert_eq!(label(""), "To: unknown", "a label without a name should say unknown");
    }
}
