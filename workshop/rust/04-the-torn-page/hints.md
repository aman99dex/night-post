Every panic message names a line in `task.rs`. On each of those lines there is an `unwrap` or an index. What should the caller hear instead?
---
For one field there are two questions: is it there (`fields.next()` gives an `Option`), and is it a number (`parse()` gives a `Result`). `Option::filter` can throw away an empty text. Then `.ok_or(BadLine::Missing("name"))?`.
---
Grams and road need the same steps, so a small helper saves writing them twice: `fn number<T: std::str::FromStr>(field: &'static str, text: Option<&str>) -> Result<T, BadLine>`. For line numbers there is `page.lines().enumerate()`, and `parse_line(line).map_err(|e| (number, e))?` adds one to the error. For lists there is `iter().max_by_key(...)`.
