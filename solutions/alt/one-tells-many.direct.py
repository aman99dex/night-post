# Straight into the hand when nobody waits, into the basket when somebody does.
class Desk:
    def __init__(self, reader):
        self.reader = reader
        self.seen = clock()
        self.open = True

    def tell(self, news):
        r = self.reader
        if not self.open or news.kind not in r.wants:
            return
        line = basket(r)
        if not line and hands(r):
            hand(r, news)
            return
        if r.deal == 'newest':
            for old in line:
                if (old.balloon, old.kind) == (news.balloon, news.kind):
                    swap(r, old, news)
                    return
        put(r, news)

    def pump(self):
        r = self.reader
        if not self.open:
            return
        while hands(r):
            self.seen = clock()
            line = basket(r)
            if not line:
                return
            hand(r, line[0])
        if clock() - self.seen > AWAY:
            cut(r)
            self.open = False

desks = [Desk(r) for r in READERS]
while is_open():
    news = next_news(50)
    for desk in desks:
        if news:
            desk.tell(news)
        desk.pump()
