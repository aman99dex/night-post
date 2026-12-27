use std::collections::HashMap;
use std::fs::{File, OpenOptions};
use std::io::{self, Read, Write};
use std::path::Path;

struct Ledger {
    file: File,
    values: HashMap<String, String>,
}

impl Ledger {
    fn open(path: &Path) -> io::Result<Ledger> {
        let mut file = OpenOptions::new().read(true).append(true).create(true).open(path)?;
        let mut text = String::new();
        file.read_to_string(&mut text)?;
        let mut values = HashMap::new();
        for line in text.lines() {
            if let Some((name, value)) = line.split_once('=') {
                values.insert(name.to_string(), value.to_string());
            }
        }
        Ok(Ledger { file, values })
    }

    fn set(&mut self, name: &str, value: &str) -> io::Result<()> {
        self.file.write_all(format!("{name}={value}\n").as_bytes())?;
        self.values.insert(name.to_string(), value.to_string());
        Ok(())
    }

    fn get(&self, name: &str) -> Option<&str> {
        self.values.get(name).map(String::as_str)
    }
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
