A line of text has two weak points: the text may contain the sign that ends it, and a short piece of it looks like a whole one. A record that starts with its lengths has neither. How would you then find out that it is damaged?
---
One possible record: checksum (4 bytes), length of the name (4 bytes), length of the value (4 bytes), name, value. Numbers become bytes with `n.to_le_bytes()` and come back with `u32::from_le_bytes`. The checksum covers everything behind it, also the lengths. Build the record in one `Vec<u8>` and write it with one `write_all`.
---
Write `fn read_record(bytes: &[u8]) -> Option<(String, String, usize)>`, which gives `None` for anything that is not whole. `bytes.get(4..8)?` never panics. In `open`, count how many bytes were good. Then cut the rest off with `file.set_len(good)` and go to that place with `file.seek(SeekFrom::Start(good))`, so that the next record does not land behind the broken one. Open the file with `write(true)` instead of `append(true)`.
