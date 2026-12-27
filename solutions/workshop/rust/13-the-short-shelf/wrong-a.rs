// Fast to read, but looks at every item when one has to leave.
use std::collections::HashMap;
use std::hash::Hash;

struct Shelf<K, V> {
    room: usize,
    clock: u64,
    items: HashMap<K, (u64, V)>,
}

impl<K: Hash + Eq + Clone, V> Shelf<K, V> {
    fn new(room: usize) -> Shelf<K, V> {
        Shelf { room, clock: 0, items: HashMap::new() }
    }

    fn len(&self) -> usize {
        self.items.len()
    }

    fn get(&mut self, key: &K) -> Option<&V> {
        self.clock += 1;
        let (used, value) = self.items.get_mut(key)?;
        *used = self.clock;
        Some(value)
    }

    fn put(&mut self, key: K, value: V) -> Option<(K, V)> {
        self.clock += 1;
        let mut leaves = None;
        if self.items.len() == self.room && !self.items.contains_key(&key) {
            let oldest = self.items.iter().min_by_key(|(_, (used, _))| *used).map(|(key, _)| key.clone());
            leaves = oldest.and_then(|key| self.items.remove_entry(&key)).map(|(key, (_, value))| (key, value));
        }
        self.items.insert(key, (self.clock, value));
        leaves
    }
}
