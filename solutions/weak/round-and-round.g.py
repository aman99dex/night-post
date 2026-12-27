# A chain of small objects that grows for ever.
class Node:
    def __init__(self, c):
        self.c = c
        self.next = None
last = Node(None)
first = last
def got():
    global last
    n = Node(letter())
    last.next = n
    last = n
on_letter(got)
text = ''
while is_open():
    if first.next is None:
        sleep()
        continue
    first = first.next
    c = first.c
    if c == '\n':
        show(text)
        text = ''
    else:
        text += c
