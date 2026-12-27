from collections import deque
stack = deque()
while is_open():
    wait()
    for _ in range(waiting()):
        c = take()
        while len(stack) > 0:
            h, o = stack[-1]
            if h >= c.height:
                break
            stack.pop()
            chalk(o, c.id - o.id)
        stack.append((c.height, c))
