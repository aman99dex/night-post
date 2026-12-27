# The right rule, but it walks along the ropes to see if two huts hang together.
while is_open():
    wait()
    letter = take()
    ropes = [[] for _ in range(letter.huts)]
    for length, a, b in sorted(letter.lines):
        seen = {a}
        stack = [a]
        while stack and b not in seen:
            for n in ropes[stack.pop()]:
                if n not in seen:
                    seen.add(n)
                    stack.append(n)
        if b not in seen:
            tie(letter, a, b)
            ropes[a].append(b)
            ropes[b].append(a)
    light(letter)
