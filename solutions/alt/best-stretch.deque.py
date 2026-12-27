from collections import deque, Counter
window = deque()
count = Counter()
while is_open():
    wait()
    crate = take()
    window.append(crate.label)
    count[crate.label] += 1
    while count[crate.label] > 1:
        count[window.popleft()] -= 1
    stamp(crate, len(window))
