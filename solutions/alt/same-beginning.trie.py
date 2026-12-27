# A trie. Throws away the leaf that nobody used for longest, as a radix tree cache does.
class Node:
    def __init__(self, note, page, parent):
        self.note = note
        self.page = page
        self.parent = parent
        self.children = {}
        self.used = 0

root = Node(0, '', None)
leaves = {}
clock = 0

while is_open():
    wait()
    letter = take()
    clock += 1
    node = root
    depth = 0
    for page in letter.pages:
        child = node.children.get(page)
        if child is None:
            break
        node = child
        node.used = clock
        depth += 1
    need = len(letter.pages) - depth
    room = free()
    while room < need:
        old = min((n for n in leaves.values() if n.used < clock), key=lambda n: n.used)
        drop(old.note)
        del old.parent.children[old.page]
        del leaves[old.note]
        if not old.parent.children and old.parent is not root:
            leaves[old.parent.note] = old.parent
        room += 1
    notes = read(letter, node.note)
    for i, note in enumerate(notes):
        child = Node(note, letter.pages[depth + i], node)
        child.used = clock
        node.children[child.page] = child
        leaves.pop(node.note, None)
        leaves[note] = child
        node = child
