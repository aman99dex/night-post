# The torn page

The scale book is copied by hand, one parcel per line: name, grams, road. Somebody spilled tea on page 12. The reading machine reached the stain, said `unwrap`, and fell over with the whole night shift.

Rust has no exceptions and no `None` that hides inside any type. A function that can fail says so in its type:

- `Option<T>` is `Some(value)` or `None`.
- `Result<T, E>` is `Ok(value)` or `Err(reason)`.

`.unwrap()` means "give me the value or crash". The question mark means "give me the value, or return the error to my caller now":

```rust
fn area(w: &str, h: &str) -> Result<u32, String> {
    let w: u32 = w.parse().map_err(|_| "bad width".to_string())?;
    let h: u32 = h.parse().map_err(|_| "bad height".to_string())?;
    Ok(w * h)
}
```

`ok_or(error)` turns an `Option` into a `Result`, and `map_err` changes the error on its way out.

Open `task.rs`. The code works on clean pages. Make it survive the tea, without a single panic:

- `parse_line("Nell Harrow; 1250; 4")` gives the entry. A field that is not there or is empty gives `BadLine::Missing` with the name of the field: `name`, `grams` or `road`. A field that does not fit its number type gives `BadLine::BadNumber` with the field and the text that was there. Report the first bad field from the left. Anything after the third field is ignored.
- `parse_page` reads all lines. Blank lines are skipped. The first bad line stops it, and the error says which line it was. The first line is number 1, and blank lines count.
- `heaviest` gives the heaviest entry, or `None` for an empty list.

## Why it matters at work
Input from outside is wrong every day: a missing column, a word where a number should be, a file cut in half. A service that calls `unwrap` on it goes down for all customers because of one. A service that writes 0 instead is worse, because nobody notices for a month. Good errors carry the field, the text and the line, so the person on duty can mend the file instead of guessing. In Rust the caller cannot forget the error, because the value is inside the `Result`.
