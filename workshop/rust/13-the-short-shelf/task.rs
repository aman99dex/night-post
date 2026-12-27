use std::collections::HashMap;
use std::hash::Hash;

struct Shelf<K, V> {
    room: usize,
    items: HashMap<K, V>,
    order: Vec<K>, // the least recently used is first
}

impl<K: Hash + Eq + Clone, V> Shelf<K, V> {
    fn new(room: usize) -> Shelf<K, V> {
        Shelf { room, items: HashMap::new(), order: Vec::new() }
    }

    fn len(&self) -> usize {
        self.items.len()
    }

    // The value for this key. Now it is the most recently used.
    fn get(&mut self, key: &K) -> Option<&V> {
        self.touch(key);
        self.items.get(key)
    }

    // Puts a value on the shelf. Gives back the item that had to leave, if any.
    fn put(&mut self, key: K, value: V) -> Option<(K, V)> {
        if self.items.contains_key(&key) {
            self.touch(&key);
            self.items.insert(key, value);
            return None;
        }
        let mut leaves = None;
        if self.items.len() == self.room {
            let oldest = self.order.remove(0);
            leaves = self.items.remove_entry(&oldest);
        }
        self.order.push(key.clone());
        self.items.insert(key, value);
        leaves
    }

    fn touch(&mut self, key: &K) {
        if let Some(at) = self.order.iter().position(|k| k == key) {
            let key = self.order.remove(at);
            self.order.push(key);
        }
    }
}
