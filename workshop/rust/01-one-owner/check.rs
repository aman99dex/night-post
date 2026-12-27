#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    const WEIGH: fn(&Parcel) -> u32 = weigh; // weigh only looks: the parcel is lent with &
    const ADD_STAMP: fn(&mut Parcel, &str) = add_stamp; // add_stamp changes it: lent with &mut
    const SEND: fn(Parcel) -> String = send; // send keeps the parcel for good: no &

    fn parcel(grams: u32) -> Parcel {
        Parcel { to: "Nell Harrow".to_string(), grams, stamps: vec![] }
    }

    #[test]
    fn a_weighing_only_looks() {
        let parcel = parcel(300);
        assert_eq!((WEIGH(&parcel), WEIGH(&parcel)), (300, 300), "the same parcel, weighed twice");
    }

    #[test]
    fn b_the_stamp_is_on_the_parcel_of_the_caller() {
        let mut parcel = parcel(300);
        ADD_STAMP(&mut parcel, "blue");
        ADD_STAMP(&mut parcel, "red");
        assert_eq!(parcel.stamps, ["blue", "red"], "the clerk looks at the parcel, and the stamps are not there. Did a copy get them?");
        assert_eq!(WEIGH(&parcel), 302, "300 g and two stamps");
    }

    #[test]
    fn c_the_whole_job() {
        assert_eq!(SEND(parcel(300)), "Nell Harrow: 300 g, then 301 g", "the stamp should be on the parcel before the second weighing");
        assert_eq!(SEND(parcel(1200)), "Nell Harrow: 1200 g, then 1201 g");
    }

    #[test]
    fn d_no_copies() {
        let copies = include_str!("task.rs").lines().any(|line| line.split("//").next().unwrap().contains(".clone()"));
        assert!(!copies, "there is a .clone() in the file. It copies the whole parcel. Lend the parcel with & or &mut instead.");
    }
}
