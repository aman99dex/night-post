#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;
    use std::path::Path;

    /// What the clerk writes, in this order.
    const DAY: [(&str, &str); 4] = [("Nell", "1250"), ("Zoë", "7"), ("Nell", "1375"), ("Pim", "31")];
    const NAMES: [&str; 6] = ["Nell", "Zoë", "Pim", "Joss", "", "\0"];

    #[track_caller]
    fn open(path: &str) -> Ledger {
        Ledger::open(Path::new(path)).unwrap_or_else(|e| {
            let tip = if e.kind() == io::ErrorKind::PermissionDenied { ".\nWindows does not let you shorten a file that was opened with append(true). Open it with write(true), and seek to the place where the next record belongs" } else { "" };
            panic!("open gave an error for a file that a crash can leave behind: {e}{tip}")
        })
    }

    fn everything(ledger: &Ledger) -> Vec<(&'static str, String)> {
        NAMES.iter().filter_map(|name| Some((*name, ledger.get(name)?.to_string()))).collect()
    }

    /// What the book should say after the first `n` records of the day.
    fn truth(n: usize) -> Vec<(&'static str, String)> {
        let find = |name: &str| DAY[..n].iter().rev().find(|(k, _)| *k == name).map(|(_, v)| v.to_string());
        NAMES.iter().filter_map(|name| Some((*name, find(name)?))).collect()
    }

    /// The first `whole` records and nothing else. A record that lost only its last sign, such as a line end, may still count.
    fn fits(found: &[(&'static str, String)], whole: usize) -> bool {
        found == truth(whole) || (whole < DAY.len() && found == truth(whole + 1))
    }

    /// Writes the whole day. Gives back the bytes of the file, and how long it was after 0, 1, 2, ... records.
    fn a_day(path: &str) -> (Vec<u8>, Vec<usize>) {
        let _ = fs::remove_file(path);
        let mut ledger = open(path);
        let size = || fs::metadata(path).unwrap().len() as usize;
        let mut ends = vec![size()];
        for (name, value) in DAY {
            ledger.set(name, value).unwrap();
            assert!(size() > *ends.last().unwrap(), "set came back, and the file did not grow. Where is the record?");
            ends.push(size());
        }
        drop(ledger);
        (fs::read(path).unwrap(), ends)
    }

    #[test]
    fn a_open_again() {
        a_day("a.log");
        assert_eq!(everything(&open("a.log")), truth(4));
        let mut ledger = open("a.log");
        ledger.set("Joss", "2").unwrap();
        assert_eq!(ledger.get("Joss"), Some("2"), "right after set, before the file is opened again");
        drop(ledger);
        assert_eq!(open("a.log").get("Joss"), Some("2"), "after the file is opened again");
        assert_eq!(open("a.log").get("Nell"), Some("1375"), "after the file is opened again");
    }

    #[test]
    fn b_any_text() {
        let odd = [("a=b", "c=d"), ("two\nlines", "one\r\ntwo\n"), ("", "no name"), ("no value", ""), ("李小龙", "🐝"), ("\0", "\0\0")];
        let mut ledger = open("b.log");
        odd.iter().for_each(|(name, value)| ledger.set(name, value).unwrap());
        drop(ledger);
        let ledger = open("b.log");
        for (name, value) in odd {
            assert_eq!(ledger.get(name), Some(value), "the value of {name:?} after opening again");
        }
    }

    #[test]
    fn c_the_lamp_goes_out_after_every_byte() {
        let (bytes, ends) = a_day("c.log");
        for cut in 0..=bytes.len() {
            fs::write("c.log", &bytes[..cut]).unwrap();
            let whole = ends[1..].iter().filter(|end| **end <= cut).count();
            let found = everything(&open("c.log"));
            assert!(fits(&found, whole), "the lamp went out after byte {cut} of {}, so {whole} records are complete\n  left: {found:?}\n right: {:?}", bytes.len(), truth(whole));
        }
    }

    #[test]
    fn d_life_goes_on_after_a_crash() {
        let (bytes, ends) = a_day("d.log");
        for cut in (0..=bytes.len()).step_by(3) {
            fs::write("d.log", &bytes[..cut]).unwrap();
            let whole = ends[1..].iter().filter(|end| **end <= cut).count();
            let mut ledger = open("d.log");
            ledger.set("Joss", "99").unwrap();
            ledger.set("Joss", "2").unwrap();
            drop(ledger);
            let ledger = open("d.log");
            assert_eq!(ledger.get("Joss"), Some("2"), "the lamp went out after byte {cut} of {}. Then Joss got 99, then 2, and the file was opened again. Is the broken piece still in the middle of the file?", bytes.len());
            let old: Vec<_> = everything(&ledger).into_iter().filter(|(name, _)| *name != "Joss").collect();
            assert!(fits(&old, whole), "the old records, after a crash at byte {cut} and two new ones\n  left: {old:?}\n right: {:?}", truth(whole));
        }
    }

    #[test]
    fn e_a_damaged_byte_is_never_a_wrong_value() {
        let (bytes, ends) = a_day("e.log");
        for at in 0..bytes.len() {
            for damage in [0x01, 0xFF] {
                let mut bad = bytes.clone();
                bad[at] ^= damage;
                fs::write("e.log", &bad).unwrap();
                let safe = ends[1..].iter().filter(|end| **end <= at).count();
                let found = everything(&open("e.log"));
                assert!(
                    (safe..=4).any(|n| found == truth(n)),
                    "byte {at} was damaged, and now the book says {found:?}.\nThe {safe} records before that byte are good. After them it should stop, or go on only with records that are not damaged."
                );
            }
        }
    }

    #[test]
    fn f_a_tail_of_zeros() {
        let (bytes, _) = a_day("f.log");
        for zeros in [1, 7, 64, 500] {
            let mut longer = bytes.clone();
            longer.resize(bytes.len() + zeros, 0);
            fs::write("f.log", &longer).unwrap();
            assert_eq!(everything(&open("f.log")), truth(4), "{zeros} zeros at the end of the file are not a record. Does the crc32 cover the lengths too?");
        }
    }

    #[test]
    fn g_set_does_not_wait_for_a_goodbye() {
        let mut ledger = open("g.log");
        ledger.set("Nell", "1250").unwrap();
        std::mem::forget(ledger); // the lamp goes out: nothing is dropped, nothing is flushed
        assert_eq!(open("g.log").get("Nell"), Some("1250"), "set came back, then the program was killed. The record was still in the memory of the program");
        // A sync in `open` does not help `set`, so look at everything except `open`.
        let code: String = include_str!("task.rs").lines().map(|line| line.split("//").next().unwrap()).collect();
        let syncs = code.split("fn ").filter(|part| !part.starts_with("open")).any(|part| part.contains(".sync_data()") || part.contains(".sync_all()"));
        assert!(syncs, "nothing on the way of a new record asks the disk to keep the bytes. When the power goes, the last records go with it. See sync_data in the task.");
    }
}
