# textbook depth first search with three colours finds the circles before anybody starts
from collections import deque
graph = {b: needs(b) for b in range(BRIDGES)}
colour = {}
cut = set()
def visit(b):
    colour[b] = 'grey'
    for n in graph[b]:
        c = colour.get(n)
        if c == 'grey':
            cut.add(n)
        elif c is None:
            visit(n)
    colour[b] = 'black'
for b in graph:
    if b not in colour:
        visit(b)
for b in cut:
    ferry(b)
indegree = {b: 0 for b in graph}
after = {b: [] for b in graph}
for b, first in graph.items():
    for n in first:
        if n not in cut:
            indegree[b] += 1
            after[n].append(b)
q = deque(b for b in graph if indegree[b] == 0)
while is_open():
    while q and crews():
        build(q.popleft())
    b = next_done()
    for other in after[b]:
        indegree[other] -= 1
        if indegree[other] == 0 and b not in cut:
            q.append(other)
