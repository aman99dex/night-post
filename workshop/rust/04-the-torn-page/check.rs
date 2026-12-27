#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(name: &str, grams: u32, road: u8) -> Entry {
        Entry { name: name.to_string(), grams, road }
    }
    fn bad(field: &'static str, text: &str) -> BadLine {
        BadLine::BadNumber { field, text: text.to_string() }
    }

    #[test]
    fn a_clean_lines() {
        assert_eq!(parse_line("Nell Harrow; 1250; 4"), Ok(entry("Nell Harrow", 1250, 4)));
        assert_eq!(parse_line("  Pim;0;255;fragile "), Ok(entry("Pim", 0, 255)), "spaces and extra fields do not matter");
    }

    #[test]
    fn b_missing_fields() {
        assert_eq!(parse_line("Nell; 12"), Err(BadLine::Missing("road")));
        assert_eq!(parse_line("Nell"), Err(BadLine::Missing("grams")));
        assert_eq!(parse_line("Nell; ; 4"), Err(BadLine::Missing("grams")), "the grams field is there but empty");
        assert_eq!(parse_line("; 12; 4"), Err(BadLine::Missing("name")), "the name is there but empty");
        assert_eq!(parse_line("; twelve"), Err(BadLine::Missing("name")), "three things are wrong here, report the first from the left");
    }

    #[test]
    fn c_bad_numbers() {
        assert_eq!(parse_line("Nell; twelve; 4"), Err(bad("grams", "twelve")));
        assert_eq!(parse_line("Nell; -3; 4"), Err(bad("grams", "-3")), "a u32 cannot be negative");
        assert_eq!(parse_line("Nell; 12; 256"), Err(bad("road", "256")), "a u8 ends at 255");
        assert_eq!(parse_line("Nell; twelve"), Err(bad("grams", "twelve")), "two things are wrong here, report the first from the left");
    }

    #[test]
    fn d_pages() {
        assert_eq!(parse_page(""), Ok(vec![]));
        assert_eq!(parse_page("Nell; 1; 2\n\n  \nPim; 3; 4\n"), Ok(vec![entry("Nell", 1, 2), entry("Pim", 3, 4)]), "blank lines are skipped");
        assert_eq!(
            parse_page("Nell; 1; 2\n\nPim; tea; 4\nJoss"),
            Err((3, bad("grams", "tea"))),
            "the first bad line is line 3: the blank line counts, and Joss comes later"
        );
    }

    #[test]
    fn e_heaviest() {
        let list = [entry("Nell", 5, 1), entry("Pim", 90, 1), entry("Joss", 12, 1)];
        assert_eq!(heaviest(&list), Some(&list[1]));
        assert_eq!(heaviest(&[]), None, "an empty list has no heaviest entry");
    }
}
