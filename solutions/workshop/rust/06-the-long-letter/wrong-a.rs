// Takes the help of the compiler: the same lifetime on both arguments.
// Reads "key = value; key = value; ..." piece by piece.
struct Fields<'a> {
    rest: &'a str,
}

impl<'a> Fields<'a> {
    fn new(text: &'a str) -> Fields<'a> {
        Fields { rest: text }
    }

    // The next key and value, without spaces around them. None at the end.
    fn next_field(&mut self) -> Option<(&'a str, &'a str)> {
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
fn find<'a>(text: &'a str, key: &'a str) -> Option<&'a str> {
    let mut fields = Fields::new(text);
    while let Some((k, value)) = fields.next_field() {
        if k == key {
            return Some(value);
        }
    }
    None
}

struct Address<'a> {
    to: &'a str,
    road: &'a str,
}

fn address(text: &str) -> Option<Address<'_>> {
    Some(Address { to: find(text, "to")?, road: find(text, "road")? })
}
