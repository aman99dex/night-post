#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    const LINE: &str = "to = Agnes Thorne; road = 4; note = mind the dog";

    #[test]
    fn a_reads_the_fields_in_order() {
        let mut fields = Fields::new(LINE);
        assert_eq!(fields.next_field(), Some(("to", "Agnes Thorne")));
        assert_eq!(fields.next_field(), Some(("road", "4")));
        assert_eq!(fields.next_field(), Some(("note", "mind the dog")));
        assert_eq!(fields.next_field(), None);
        assert_eq!(Fields::new(" ;; lonely ;").next_field(), Some(("lonely", "")));
    }

    #[test]
    fn b_two_fields_at_the_same_time() {
        let text = LINE.to_string();
        let mut fields = Fields::new(&text);
        let first = fields.next_field();
        let second = fields.next_field(); // `first` is still needed below. A field borrows from the text, not from the machine
        assert_eq!((first, second), (Some(("to", "Agnes Thorne")), Some(("road", "4"))));
    }

    #[test]
    fn c_a_field_outlives_the_machine() {
        let text = LINE.to_string();
        let field = {
            let mut fields = Fields::new(&text);
            fields.next_field() // the machine is gone after this block. The text is not, so the field is still good
        };
        assert_eq!(field, Some(("to", "Agnes Thorne")));
    }

    #[test]
    fn d_the_answer_does_not_need_the_key() {
        let text = LINE.to_string();
        let road = {
            let key = String::from("road");
            find(&text, &key) // the key is gone after this block. The answer comes from the text, so it is still good
        };
        assert_eq!(road, Some("4"));
        assert_eq!(find(&text, "smell"), None);
    }

    #[test]
    fn e_an_address() {
        let text = LINE.to_string();
        let found = address(&text).expect("the line has a name and a road");
        assert_eq!((found.to, found.road), ("Agnes Thorne", "4"));
        assert!(text.as_bytes().as_ptr_range().contains(&found.to.as_ptr()), "the name should point into the text, not at a copy");
        assert!(address("to = Agnes Thorne").is_none(), "there is no road, so there is no address");
    }
}
