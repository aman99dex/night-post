// Fast, because the last records wait in the memory of the program.
use std::collections::HashMap;
use std::fs::{File, OpenOptions};
use std::io::{self, BufWriter, Read, Seek, SeekFrom, Write};
use std::path::Path;

struct Ledger {
    file: BufWriter<File>,
    end: u64, // where the next record goes
    values: HashMap<String, String>,
}

impl Ledger {
    fn open(path: &Path) -> io::Result<Ledger> {
        let mut file = OpenOptions::new().read(true).write(true).create(true).truncate(false).open(path)?;
        let mut bytes = Vec::new();
        file.read_to_end(&mut bytes)?;
        let (mut values, mut good) = (HashMap::new(), 0);
        while let Some((name, value, size)) = read_record(&bytes[good..]) {
            values.insert(name, value);
            good += size;
        }
        if good < bytes.len() {
            file.set_len(good as u64)?; // the rest was never finished
            file.sync_data()?;
        }
        file.seek(SeekFrom::Start(good as u64))?;
        Ok(Ledger { file: BufWriter::new(file), end: good as u64, values })
    }

    fn set(&mut self, name: &str, value: &str) -> io::Result<()> {
        let record = write_record(name, value)?;
        self.file.write_all(&record)?;
        self.end += record.len() as u64;
        self.values.insert(name.to_string(), value.to_string());
        Ok(())
    }

    fn get(&self, name: &str) -> Option<&str> {
        self.values.get(name).map(String::as_str)
    }
}

// crc32 of the rest | length of the name | length of the value | name | value
fn write_record(name: &str, value: &str) -> io::Result<Vec<u8>> {
    let mut record = vec![0; 4];
    for text in [name, value] {
        let size = u32::try_from(text.len()).map_err(|_| io::Error::new(io::ErrorKind::InvalidInput, "the text is too long"))?;
        record.extend(size.to_le_bytes());
    }
    record.extend(name.as_bytes());
    record.extend(value.as_bytes());
    let crc = crc32(&record[4..]);
    record[..4].copy_from_slice(&crc.to_le_bytes());
    Ok(record)
}

// Name, value and size of the first record, or None when it is not whole.
fn read_record(bytes: &[u8]) -> Option<(String, String, usize)> {
    let number = |at: usize| Some(u32::from_le_bytes(bytes.get(at..at + 4)?.try_into().ok()?));
    let crc = number(0)?;
    let value_at = 12usize.checked_add(number(4)? as usize)?;
    let size = value_at.checked_add(number(8)? as usize)?;
    if crc32(bytes.get(4..size)?) != crc {
        return None;
    }
    let text = |from: usize, to: usize| String::from_utf8(bytes[from..to].to_vec()).ok();
    Some((text(12, value_at)?, text(value_at, size)?, size))
}

// The usual CRC-32, one bit at a time.
fn crc32(bytes: &[u8]) -> u32 {
    let mut crc = u32::MAX;
    for &byte in bytes {
        crc ^= u32::from(byte);
        for _ in 0..8 {
            crc = if crc & 1 == 1 { (crc >> 1) ^ 0xEDB8_8320 } else { crc >> 1 };
        }
    }
    !crc
}
