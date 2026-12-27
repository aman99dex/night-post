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

// One line of the book, for example "Nell Harrow; 1250; 4".
fn parse_line(line: &str) -> Result<Entry, BadLine> {
    let mut fields = line.split(';').map(str::trim);
    let name = fields.next().unwrap().to_string();
    let grams = fields.next().unwrap().parse().unwrap();
    let road = fields.next().unwrap().parse().unwrap();
    Ok(Entry { name, grams, road })
}

// All lines of a page, or the number of the first bad line and what is wrong with it.
fn parse_page(page: &str) -> Result<Vec<Entry>, (usize, BadLine)> {
    let mut entries = Vec::new();
    for line in page.lines() {
        entries.push(parse_line(line).unwrap());
    }
    Ok(entries)
}

fn heaviest(entries: &[Entry]) -> Option<&Entry> {
    let mut best = &entries[0];
    for entry in entries {
        if entry.grams > best.grams {
            best = entry;
        }
    }
    Some(best)
}
