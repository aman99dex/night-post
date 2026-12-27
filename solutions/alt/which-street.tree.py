# A tree of bits: walk down the address and remember the last sign that was seen.
class Node:
    def __init__(self):
        self.kids = [None, None]
        self.way = None

def build():
    root = Node()
    for road in roads():
        node = root
        for i in range(road.bits):
            bit = road.start >> (31 - i) & 1
            if node.kids[bit] is None:
                node.kids[bit] = Node()
            node = node.kids[bit]
        node.way = road.way
    return root

def way_to(root, address):
    node, way = root, None
    for i in range(33):
        if node.way is not None:
            way = node.way
        if i == 32:
            break
        node = node.kids[address >> (31 - i) & 1]
        if node is None:
            break
    return way

def inside(address, block):
    return address >> (32 - block.bits) == block.start >> (32 - block.bits)

root, version, talks = build(), map_number(), {}
while is_open():
    p = next_parcel()
    if version != map_number():
        root, version = build(), map_number()
    back = (p.to, p.door, p.sender, p.back)
    ok = not inside(p.to, HOME) or (back in talks and clock() - talks[back] <= HUSH)
    if not ok and (inside(p.sender, HOME) or not inside(p.to, SHELVES)):
        for line in doors(p.to):
            if line.door == p.door and inside(p.sender, line):
                ok = True
                break
    if ok:
        pass_on(p, way_to(root, p.to))
        talks[back] = talks[(p.sender, p.back, p.to, p.door)] = clock()
    else:
        turn_away(p)
