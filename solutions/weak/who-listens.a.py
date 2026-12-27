# A copy and a try, but the slow ones hold up the line.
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
        try:
            person.hear(news)
        except Exception as e:
            print(e)
        if person in self.people:
            self.people[person] = now() - start

    def ring(self, news):
        for person, took in list(self.people.items()):
            if person not in self.people:
                continue
            if False:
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
