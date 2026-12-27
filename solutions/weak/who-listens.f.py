# Walks along the live list.
from collections import deque

SLOW = 100

class Bell:
    def __init__(self):
        self.people = {}        # person -> ticks it took to tell them last time
        self.later = deque()
        self.order = []

    def join(self, person):
        self.people[person] = 0
        self.order.append(person)

    def leave(self, person):
        self.people.pop(person, None)
        self.order.remove(person)

    def tell(self, person, news):
        start = now()
        try:
            person.hear(news)
        except Exception as e:
            print(e)
        if person in self.people:
            self.people[person] = now() - start

    def ring(self, news):
        for person in self.order:
            if self.people.get(person, 0) > SLOW:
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
