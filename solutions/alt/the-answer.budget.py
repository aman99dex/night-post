# Written from memory, as a small scheduler: classes, a token budget, least recently used openings, a moving average for the router.
class Router:
    def __init__(self):
        self.good = {}

    def pick(self, kind):
        return 'little' if self.good.get(kind, 0.8) > 0.5 else 'reader'

    def learn(self, kind, ok):
        self.good[kind] = 0.8 * self.good.get(kind, 0.8) + 0.2 * ok

def blocks(words):
    return (words + 9) // 10

router = Router()
queue = []
width = {}
LONGEST = 11     # an answer has at most 110 words

while is_open():
    while waiting():
        letter = take()
        queue.insert(0, letter) if letter.fell else queue.append(letter)

    running = burning()
    stored = openings()
    names = {o.name for o in stored}
    use = sum(o.blocks for o in stored)
    soon = set()
    for x in running:
        use += blocks(x.words) + LONGEST
        if x.opening not in names and x.opening not in soon:
            use += blocks(x.opening_words)
            soon.add(x.opening)
    busy = {x.opening for x in running}

    # admission
    while queue:
        x = queue[0]
        extra = blocks(x.words) + LONGEST
        if x.opening not in names and x.opening not in soon:
            extra += blocks(x.opening_words)
        idle = sorted([o for o in stored if o.name not in busy and o.name != x.opening], key=lambda o: o.last)
        while use + extra > BLOCKS and idle:
            o = idle.pop(0)
            if forget(o):
                use -= o.blocks
                stored.remove(o)
                names.discard(o.name)
        if use + extra > BLOCKS:
            break
        queue.pop(0)
        start(x, router.pick(x.kind))
        keep(x)
        width[x.id] = 4
        running.append(x)
        busy.add(x.opening)
        if x.opening not in names:
            soon.add(x.opening)
        use += extra

    # the budget of one step: answers first, then pieces of questions, then guesses
    writing = [x for x in running if not x.unread]
    reading = [x for x in running if x.unread]
    budget = ROOM - len(writing)
    for x in reading:
        speed = 4 if x.mind == 'little' else 1
        n = min(x.unread, budget * speed)
        if n <= 0:
            break
        read(x, n)
        budget -= (n + speed - 1) // speed
    asked = {}
    for x in writing:
        if x.mind == 'reader' and budget > 0:
            n = min(width[x.id], budget)
            guess(x, n)
            asked[x.id] = n
            budget -= n
    step()

    for x in burning():
        if x.done:
            if x.mind == 'little':
                ok = check(x)
                router.learn(x.kind, ok)
                if not ok:
                    start(x, 'reader')
                    keep(x)
                    width[x.id] = 4
                    continue
            send(x)
        elif x.id in asked:
            n = asked[x.id]
            width[x.id] = min(20, width[x.id] + 4) if x.right >= n else max(1, x.right)
