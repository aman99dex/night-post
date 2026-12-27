// Copies the parcel until the compiler is quiet.
#[derive(Clone)]
struct Parcel {
    to: String,
    grams: u32,
    stamps: Vec<String>,
}

// What the scale shows. Every stamp weighs one gram.
fn weigh(parcel: Parcel) -> u32 {
    parcel.grams + parcel.stamps.len() as u32
}

// Puts one more stamp on the parcel.
fn add_stamp(mut parcel: Parcel, stamp: &str) {
    parcel.stamps.push(stamp.to_string());
}

// The whole job at the counter. After this the parcel has left the office.
fn send( parcel: Parcel) -> String {
    let before = weigh(parcel.clone());
    let stamp = if before > 1000 { "heavy" } else { "light" };
    add_stamp(parcel.clone(), stamp);
    let after = weigh(parcel.clone());
    format!("{}: {before} g, then {after} g", parcel.to)
}
