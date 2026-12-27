import heapq

class Planner:
    def neighbours(self, square):
        x, y = square
        for dx, dy in [(1, 0), (-1, 0), (0, 1), (0, -1)]:
            yield (x + dx, y + dy)

    def cost(self, square):
        if room(square) == 0:
            return None
        cost = 1 if ground(square) == '.' else 3
        if room(square) == 1:
            cost += 3
        return cost

    def search(self, start, goal):
        h = lambda s: abs(s[0] - goal[0]) + abs(s[1] - goal[1])
        queue = [(h(start), 0, start)]
        best = {start: 0}
        parent = {start: None}
        while queue:
            _, g, square = heapq.heappop(queue)
            if square == goal:
                path = []
                while square != start:
                    path.append(square)
                    square = parent[square]
                return path[::-1]
            if g > best[square]:
                continue
            for n in self.neighbours(square):
                c = self.cost(n)
                if c is not None and g + c < best.get(n, float('inf')):
                    best[n] = g + c
                    parent[n] = square
                    heapq.heappush(queue, (g + c + h(n), g + c, n))
        return []

planner = Planner()
while is_open():
    path = planner.search(PIP.at, PIP.goal)
    for i in range(len(path)):
        if not step(path[i]):
            break
        if news():
            break
