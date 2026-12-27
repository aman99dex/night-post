parent = list(range(VILLAGES))
rank = [0] * VILLAGES
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x
def union(a, b):
    a, b = find(a), find(b)
    if a == b:
        return
    if rank[a] < rank[b]:
        a, b = b, a
    parent[b] = a
    if rank[a] == rank[b]:
        rank[a] += 1
while is_open():
    wait()
    letter = take()
    if letter.kind == 'road':
        union(letter.a, letter.b)
        draw(letter)
    else:
        answer(letter, find(letter.a) == find(letter.b))
