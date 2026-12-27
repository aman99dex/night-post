# textbook LC739: stack of positions, heights in a list
crates = []
heights = []
stack = []
while is_open():
    wait()
    c = take()
    i = len(heights)
    crates.append(c)
    heights.append(c.height)
    while stack and heights[stack[-1]] < heights[i]:
        j = stack.pop()
        chalk(crates[j], i - j)
    stack.append(i)
