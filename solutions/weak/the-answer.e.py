# Never forgets an opening.
from collections import deque

line = deque()              # letters I hold but have not started
tried, passed = {}, {}      # how good the little mind is at each kind
trust = {}                  # letter -> how many words to guess ahead
ANSWER = 9                  # blocks to keep free for an answer. We do not know its length

def mind_for(kind):
    n = tried.get(kind, 0)
    return 'little' if n < 3 or passed[kind] / n > 0.5 else 'reader'

def begin(letter, mind):
    start(letter, mind)
    keep(letter)
    trust[letter] = 3

while is_open():
    while waiting():
        letter = take()
        if letter.fell:
            line.appendleft(letter)
        else:
            line.append(letter)
    fire = burning()

    # 1. Let letters in while there is a place for them and for the answers that still grow.
    kept = {o.name: o for o in openings()}
    promised = sum(x.words // 10 + ANSWER for x in fire) + sum(o.blocks for o in kept.values())
    promised += sum(x.opening_words // 10 for x in fire if x.opening not in kept)
    in_use = {x.opening for x in fire}
    while line:
        letter = line[0]
        need = letter.words // 10 + ANSWER
        if letter.opening not in kept:
            need += letter.opening_words // 10
        # Forget the opening that nobody has used for longest.
        while promised + need > BLOCKS:
            if fire:
                break
            old = [o for o in kept.values() if o.name not in in_use and o.name != letter.opening]
            if not old:
                break
            o = min(old, key=lambda o: o.last)
            forget(o)
            del kept[o.name]
            promised -= o.blocks
        if promised + need > BLOCKS:
            break
        line.popleft()
        begin(letter, mind_for(letter.kind))
        fire.append(letter)
        in_use.add(letter.opening)
        promised += need

    # 2. Share the ROOM of one step: writing first, then reading in pieces, then guesses.
    room = ROOM - sum(1 for x in fire if not x.unread)
    for x in fire:
        if x.unread and room > 0:
            price = 0.25 if x.mind == 'little' else 1
            n = min(x.unread, int(room / price))
            read(x, n)
            room -= n * price
    asked = {}
    for x in fire:
        if not x.unread and x.mind == 'reader':
            n = max(0, min(trust[x], int(room)))
            guess(x, n)
            asked[x] = n
            room -= n
    step()

    # 3. Look at what is finished. The little mind is often wrong, so check it.
    for x in burning():
        if x.done:
            if x.mind == 'little':
                fine = check(x)
                tried[x.kind] = tried.get(x.kind, 0) + 1
                passed[x.kind] = passed.get(x.kind, 0) + fine
                if not fine:
                    begin(x, 'reader')
                    continue
            send(x)
        elif asked.get(x):
            trust[x] = min(24, trust[x] * 2) if x.right == asked[x] else max(1, trust[x] // 2)
