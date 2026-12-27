# A queue that grows as much as it needs. The chip has nothing to give it.
from collections import deque
q = deque()

def take():
    q.append(letter())

on_letter(take)
text = ''
while is_open():
    if not q:
        sleep()
        continue
    c = q.popleft()
    if c == '\n':
        show(text)
        text = ''
    else:
        text += c
