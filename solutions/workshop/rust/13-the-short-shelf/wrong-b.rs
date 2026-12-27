// First in, first out: reading does not count as use.
use std::collections::HashMap;
use std::hash::Hash;

struct Node<K, V> {
    key: K,
    value: V,
    older: Option<usize>,
    newer: Option<usize>,
}

struct Shelf<K, V> {
    room: usize,
    places: HashMap<K, usize>, // key -> number of its node
    nodes: Vec<Node<K, V>>,
    oldest: Option<usize>,
    newest: Option<usize>,
}

impl<K: Hash + Eq + Clone, V> Shelf<K, V> {
    fn new(room: usize) -> Shelf<K, V> {
        Shelf { room, places: HashMap::new(), nodes: Vec::new(), oldest: None, newest: None }
    }

    fn len(&self) -> usize {
        self.nodes.len()
    }

    // The value for this key. Now it is the most recently used.
    fn get(&mut self, key: &K) -> Option<&V> {
        let at = *self.places.get(key)?;
        Some(&self.nodes[at].value)
    }

    // Puts a value on the shelf. Gives back the item that had to leave, if any.
    fn put(&mut self, key: K, value: V) -> Option<(K, V)> {
        if let Some(&at) = self.places.get(&key) {
            self.nodes[at].value = value;
            self.unhook(at);
            self.hook_newest(at);
            return None;
        }
        let node = Node { key: key.clone(), value, older: None, newer: None };
        if self.nodes.len() < self.room {
            let at = self.nodes.len();
            self.nodes.push(node);
            self.places.insert(key, at);
            self.hook_newest(at);
            return None;
        }
        let at = self.oldest.expect("a full shelf has an oldest item");
        self.unhook(at);
        let gone = std::mem::replace(&mut self.nodes[at], node);
        self.places.remove(&gone.key);
        self.places.insert(key, at);
        self.hook_newest(at);
        Some((gone.key, gone.value))
    }

    // Takes a node out of the order. Its neighbours now know each other.
    fn unhook(&mut self, at: usize) {
        let (older, newer) = (self.nodes[at].older, self.nodes[at].newer);
        match older {
            Some(older) => self.nodes[older].newer = newer,
            None => self.oldest = newer,
        }
        match newer {
            Some(newer) => self.nodes[newer].older = older,
            None => self.newest = older,
        }
    }

    fn hook_newest(&mut self, at: usize) {
        self.nodes[at].older = self.newest;
        self.nodes[at].newer = None;
        match self.newest {
            Some(newest) => self.nodes[newest].newer = Some(at),
            None => self.oldest = Some(at),
        }
        self.newest = Some(at);
    }
}
