#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    /// Something the price desk has never seen.
    struct Piano;
    impl Postage for Piano {
        fn grams(&self) -> u32 {
            300_000
        }
        fn extra(&self) -> u32 {
            1000
        }
    }

    const PARCELS: fn(&[Parcel]) -> u32 = total; // total takes a list of any type with a price
    const PIANOS: fn(&[Piano]) -> u32 = total; // even a type that only the check knows
    const MIXED: fn(&[Box<dyn Postage>]) -> u32 = mixed_total; // mixed_total takes boxes with anything that has a price
    const FLOATS: fn(&[f64]) -> Option<&f64> = largest; // f64 can be compared with >, but it is not Ord

    /// Can be compared, cannot be copied or cloned.
    #[derive(Debug, PartialEq, PartialOrd)]
    struct Bell(u32);

    #[test]
    fn a_parcels_have_a_price() {
        assert_eq!(Parcel { grams: 1000, fragile: false }.price(), 120, "20, and 100 for the weight");
        assert_eq!(Parcel { grams: 1000, fragile: true }.price(), 170, "20, 100 for the weight, and 50 because it is fragile");
        assert_eq!(Parcel { grams: 1000, fragile: true }.grams(), 1000);
    }

    #[test]
    fn b_totals() {
        assert_eq!(total(&[Letter { pages: 2 }, Letter { pages: 4 }]), 43);
        assert_eq!(PARCELS(&[Parcel { grams: 1000, fragile: true }, Parcel { grams: 10, fragile: false }]), 191);
        assert_eq!(PIANOS(&[Piano]), 31_020);
    }

    #[test]
    fn c_a_mixed_list() {
        let list: Vec<Box<dyn Postage>> = vec![Box::new(Letter { pages: 2 }), Box::new(Parcel { grams: 1000, fragile: true }), Box::new(Piano)];
        assert_eq!(MIXED(&list), 21 + 170 + 31_020);
        assert_eq!(MIXED(&[]), 0);
    }

    #[test]
    fn d_largest() {
        assert_eq!(FLOATS(&[1.5, 9.25, 3.0]), Some(&9.25));
        assert_eq!(largest(&["ash", "reed", "fenn"]), Some(&"reed"));
        assert_eq!(largest(&[Bell(3), Bell(8), Bell(5)]), Some(&Bell(8)));
        assert_eq!(largest::<u32>(&[]), None);
    }
}
