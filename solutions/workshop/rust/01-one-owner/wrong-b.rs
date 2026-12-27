// The stamp lands on a copy.
#[derive(Clone)]
struct Parcel {
    to: String,
    grams: u32,
    stamps: Vec<String>,
}

// What the scale shows. Every stamp weighs one gram.
fn weigh(parcel: &Parcel) -> u32 {
    parcel.grams + parcel.stamps.len() as u32
}

// Puts one more stamp on the parcel.
fn add_stamp(parcel: &mut Parcel, stamp: &str) {
    let mut parcel = parcel.clone();
    parcel.stamps.push(stamp.to_string());
}

// The whole job at the counter. After this the parcel has left the office.
fn send(mut parcel: Parcel) -> String {
    let before = weigh(&parcel);
    let stamp = if before > 1000 { "heavy" } else { "light" };
    add_stamp(&mut parcel, stamp);
    let after = weigh(&parcel);
    format!("{}: {before} g, then {after} g", parcel.to)
}
