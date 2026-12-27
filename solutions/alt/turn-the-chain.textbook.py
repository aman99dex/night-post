# LeetCode 206, 876 and 142 from memory.
HEAD = 0

def reverse():
    prev, cur, nxt = 1, 2, 3
    hold(cur, HEAD)
    while holds(cur):
        hold(nxt, cur)
        step(nxt)          # nxt = cur.next
        couple(cur, prev)  # cur.next = prev
        hold(prev, cur)
        hold(cur, nxt)
    return prev

def split():
    slow, fast, second = 1, 2, 3
    hold(slow, HEAD)
    hold(fast, HEAD)
    step(fast)             # fast = head.next
    while holds(fast):
        step(fast)
        if holds(fast):
            step(fast)
            step(slow)
    hold(second, slow)
    step(second)
    couple(slow, None)
    return second

def detect_cycle():
    slow, fast = 1, 2
    hold(slow, HEAD)
    hold(fast, HEAD)
    while holds(fast):
        step(fast)
        if not holds(fast):
            return None
        step(fast)
        step(slow)
        if same(slow, fast):
            hold(3, HEAD)
            while not same(3, slow):
                step(3)
                step(slow)
            return slow
    return None

while is_open():
    wait()
    letter = take()
    haul(letter)
    if letter.kind == "turn":
        done(letter, reverse())
    elif letter.kind == "half":
        done(letter, split())
    else:
        done(letter, detect_cycle())
