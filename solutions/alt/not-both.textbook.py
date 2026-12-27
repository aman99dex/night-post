# House Robber III from memory, for the whole tree at every note.
def dfs(n):
    node = hut(n)
    rob, skip = node.watch, 0
    for child in node.below:
        r, s = dfs(child)
        rob += s
        skip += max(r, s)
    return rob, skip

while is_open():
    wait()
    note = take()
    answer(note, max(dfs(0)))
