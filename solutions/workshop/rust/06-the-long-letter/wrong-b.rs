// Lets Rust fill in the lifetime of next_field: it takes the one of &mut self.
// Reads "key = value; key = value; ..." piece by piece.
struct Fields<'a> {
    rest: &'a str,
}

impl<'a> Fields<'a> {
    fn new(text: &'a str) -> Fields<'a> {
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
fn find<'a>(text: &'a str, key: &str) -> Option<&'a str> {
    text.split(';').filter_map(|field| field.split_once('=')).find(|(k, _)| k.trim() == key).map(|(_, value)| value.trim())
}

struct Address<'a> {
    to: &'a str,
    road: &'a str,
}

fn address(text: &str) -> Option<Address<'_>> {
    Some(Address { to: find(text, "to")?, road: find(text, "road")? })
}
