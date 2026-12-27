// Reads "key = value; key = value; ..." piece by piece.
struct Fields {
    rest: &str,
}

impl Fields {
    fn new(text: &str) -> Fields {
        Fields { rest: text }
    }

    // The next key and value, without spaces around them. None at the end.
    fn next_field(&mut self) -> Option<(&str, &str)> {
        while !self.rest.is_empty() {
            let (field, rest) = self.rest.split_once(';').unwrap_or((self.rest, ""));
            self.rest = rest;
            if !field.trim().is_empty() {
                let (key, value) = field.split_once('=').unwrap_or((field, ""));
                return Some((key.trim(), value.trim()));
            }
        }
        None
    }
}

// The value of the first field with this key.
fn find(text: &str, key: &str) -> Option<&str> {
    let mut fields = Fields::new(text);
    while let Some((k, value)) = fields.next_field() {
        if k == key {
            return Some(value);
        }
    }
    None
}

struct Address {
    to: &str,
    road: &str,
}

fn address(text: &str) -> Option<Address> {
    Some(Address { to: find(text, "to")?, road: find(text, "road")? })
}
