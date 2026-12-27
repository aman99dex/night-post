# The trie of LeetCode 211 from memory: 26 places in every node.
class TrieNode:
    def __init__(self):
        self.children = [None] * 26
        self.count = 0

class Trie:
    def __init__(self):
        self.root = TrieNode()

    def insert(self, word):
        node = self.root
        for ch in word:
            i = ord(ch) - ord("a")
            if node.children[i] is None:
                node.children[i] = TrieNode()
            node = node.children[i]
            node.count += 1

    def count_prefix(self, prefix):
        def dfs(node, i):
            if i == len(prefix):
                return node.count
            if prefix[i] == "?":
                return sum(dfs(child, i + 1) for child in node.children if child)
            child = node.children[ord(prefix[i]) - ord("a")]
            return dfs(child, i + 1) if child else 0
        return dfs(self.root, 0)

trie = Trie()
while is_open():
    wait()
    climber = take()
    trie.insert(climber.name)
    answer(climber, trie.count_prefix(climber.looks_for))
