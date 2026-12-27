# The error is caught, but around the whole ring.
from collections import deque

SLOW = 100

class Bell:
    def __init__(self):
        self.people = {}        # person -> ticks it took to tell them last time
        self.later = deque()

    def join(self, person):
        self.people[person] = 0

    def leave(self, person):
        self.people.pop(person, None)

    def tell(self, person, news):
        start = now()
        person.hear(news)
        if person in self.people:
            self.people[person] = now() - start

    def ring(self, news):
        try:
            self.ring_all(news)
        except Exception:
            pass

    def ring_all(self, news):
        for person, took in list(self.people.items()):
            if person not in self.people:
                continue
            if took > SLOW:
                self.later.append((person, news))
            else:
                self.tell(person, news)

    def quiet(self):
        if not self.later:
            return False
        person, news = self.later.popleft()
        if person in self.people:
            self.tell(person, news)
        return True
