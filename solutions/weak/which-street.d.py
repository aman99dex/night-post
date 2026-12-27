# Remembers the way of every address that it has looked up, and never looks again.
def inside(address, block):
    rest = 32 - block.bits
    return address >> rest == block.start >> rest

ways = {}       # (bits, first bits of the address) -> way
lengths = []    # which numbers of bits exist, longest first
known = 0
found = {}

def read_map():
    global known, lengths
    ways.clear()
    known = map_number()
    seen = set()
    for road in roads():
        ways[road.bits, road.start >> (32 - road.bits)] = road.way
        seen.add(road.bits)
    lengths = sorted(seen, reverse=True)

def way_to(address):
    for bits in lengths:
        key = (bits, address >> (32 - bits))
        if key in ways:
            return ways[key]

talks = {}      # (from, its door, to, its door) -> last tick

def may_enter(parcel, answer):
    if not inside(parcel.to, HOME):
        return True
    if clock() - talks.get(answer, -HUSH - 1) <= HUSH:
        return True
    if inside(parcel.to, SHELVES) and not inside(parcel.sender, HOME):
        return False
    return any(line.door == parcel.door and inside(parcel.sender, line) for line in doors(parcel.to))

while is_open():
    parcel = next_parcel()
    if known != map_number():
        read_map()
    talk = (parcel.sender, parcel.back, parcel.to, parcel.door)
    answer = (parcel.to, parcel.door, parcel.sender, parcel.back)
    if may_enter(parcel, answer):
        if parcel.to not in found:
            found[parcel.to] = way_to(parcel.to)
        pass_on(parcel, found[parcel.to])
        talks[talk] = talks[answer] = clock()
    else:
        turn_away(parcel)
