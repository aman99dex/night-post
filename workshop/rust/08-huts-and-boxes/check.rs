#![allow(dead_code)]
include!("task.rs");

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_parcels_in_parcels() {
        let letter = Parcel::Letter { grams: 20 };
        let small = Parcel::Wrapped { paper: 5, inside: Box::new(letter) };
        let large = Parcel::Wrapped { paper: 100, inside: Box::new(small) };
        assert_eq!(grams(&large), 125);
    }

    #[test]
    fn b_paths() {
        let (valley, ridge, mill) = (Hut::new("valley"), Hut::new("ridge"), Hut::new("mill"));
        adopt(&ridge, &mill);
        adopt(&valley, &ridge);
        assert_eq!(mill.path(), "valley/ridge/mill");
        assert_eq!(valley.path(), "valley");
    }

    #[test]
    fn c_a_parent_keeps_its_children() {
        let valley = Hut::new("valley");
        let mill = Hut::new("mill");
        adopt(&valley, &mill);
        let watch = Rc::downgrade(&mill);
        drop(mill);
        assert!(watch.upgrade().is_some(), "the mill is gone, but the valley should keep its children alive");
        assert_eq!(watch.upgrade().unwrap().path(), "valley/mill");
    }

    #[test]
    fn d_a_tree_without_an_owner_goes_away() {
        let valley = Hut::new("valley");
        let mill = Hut::new("mill");
        adopt(&valley, &mill);
        let (watch_valley, watch_mill) = (Rc::downgrade(&valley), Rc::downgrade(&mill));
        drop(valley);
        assert!(
            watch_valley.upgrade().is_none(),
            "nobody outside owns the valley any more, but it is still in memory. {} owner is left: who is it?",
            watch_valley.strong_count()
        );
        assert_eq!(mill.path(), "mill", "the parent of the mill is gone, so the path starts with the mill");
        drop(mill);
        assert!(watch_mill.upgrade().is_none(), "nobody owns the mill any more, but it is still in memory");
    }

    #[test]
    fn e_the_board() {
        let board = RefCell::new(vec!["mind the dog".to_string(), "tea at four".to_string()]);
        repeat_first(&board);
        assert_eq!(*board.borrow(), ["mind the dog", "tea at four", "mind the dog"]);
        let empty = RefCell::new(vec![]);
        repeat_first(&empty);
        assert!(empty.borrow().is_empty(), "an empty board stays empty");
    }
}
