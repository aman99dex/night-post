#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    const LOUD: fn(&str) -> String = loud; // loud makes new text, so it must return text that owns itself

    /// Is `part` a view into `whole`, and not a copy somewhere else?
    fn inside(part: &str, whole: &str) -> bool {
        let (p, w) = (part.as_bytes().as_ptr_range(), whole.as_bytes().as_ptr_range());
        w.start <= p.start && p.end <= w.end
    }

    #[test]
    fn a_loud() {
        assert_eq!(LOUD("Zoë"), "ZOË");
        assert_eq!(LOUD("Corvin Ash"), "CORVIN ASH");
    }

    #[test]
    fn b_short_plain_names() {
        assert_eq!(short("Corvin Ash", 6), "Corvin");
        assert_eq!(short("Pim", 3), "Pim");
        assert_eq!(short("Pim", 0), "");
        assert_eq!(short("Pim", 10), "Pim", "Pim has only 3 letters, so the whole name fits");
    }

    #[test]
    fn c_short_counts_letters_not_bytes() {
        assert_eq!(short("Zoë Lind", 3), "Zoë", "the first 3 letters of Zoë Lind (they need 4 bytes)");
        assert_eq!(short("Zoë Lind", 4), "Zoë ", "the first 4 letters of Zoë Lind");
        assert_eq!(short("Åsa Öberg", 5), "Åsa Ö", "the first 5 letters of Åsa Öberg");
        assert_eq!(short("李小龙", 2), "李小", "the first 2 letters of 李小龙 (3 bytes each)");
        let name = String::from("Zoë Lind");
        assert!(inside(short(&name, 3), &name), "short should return a slice of the name, not a copy");
    }

    #[test]
    fn d_street() {
        assert_eq!(street("Agnes Thorne, Mill Lane 4"), "Mill Lane 4", "the comma and the space do not belong to the street");
        assert_eq!(street("Agnes,Mill Lane 4 , back door "), "Mill Lane 4 , back door", "only the first comma counts");
        assert_eq!(street(" The lighthouse "), "The lighthouse", "a line without a comma is all street");
        assert_eq!(street("Zoë, Åsgatan 2"), "Åsgatan 2");
        assert_eq!(street("Nobody,"), "", "nothing after the comma");
    }

    #[test]
    fn e_last() {
        let weights = vec![10, 20, 30, 40];
        assert_eq!(last(&weights, 2), [30, 40]);
        assert_eq!(last(&weights, 4), [10, 20, 30, 40]);
        assert_eq!(last(&weights, 0), [0u32; 0]);
        assert_eq!(last(&weights, 9), [10, 20, 30, 40], "there are only 4 weights, so all of them");
        assert_eq!(last(&[], 3), [0u32; 0], "an empty scale book");
    }
}
