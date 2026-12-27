// Never crashes, and writes 0 when it cannot read a number.
use std::str::FromStr;

#[derive(Debug, PartialEq)]
struct Entry {
    name: String,
    grams: u32,
    road: u8,
}

#[derive(Debug, PartialEq)]
enum BadLine {
    Missing(&'static str),
    BadNumber { field: &'static str, text: String },
}

fn present<'a>(field: &'static str, text: Option<&'a str>) -> Result<&'a str, BadLine> {
    text.filter(|t| !t.is_empty()).ok_or(BadLine::Missing(field))
}

fn number<T: FromStr + Default>(field: &'static str, text: Option<&str>) -> Result<T, BadLine> {
    let text = present(field, text)?;
    Ok(text.parse().unwrap_or_default())
}

// One line of the book, for example "Nell Harrow; 1250; 4".
fn parse_line(line: &str) -> Result<Entry, BadLine> {
    let mut fields = line.split(';').map(str::trim);
    let name = present("name", fields.next())?.to_string();
    let grams = number("grams", fields.next())?;
    let road = number("road", fields.next())?;
    Ok(Entry { name, grams, road })
}

// All lines of a page, or the number of the first bad line and what is wrong with it.
fn parse_page(page: &str) -> Result<Vec<Entry>, (usize, BadLine)> {
    let mut entries = Vec::new();
    for (i, line) in page.lines().enumerate() {
        if !line.trim().is_empty() {
            entries.push(parse_line(line).map_err(|bad| (i + 1, bad))?);
        }
    }
    Ok(entries)
}

fn heaviest(entries: &[Entry]) -> Option<&Entry> {
    entries.iter().max_by_key(|entry| entry.grams)
}
