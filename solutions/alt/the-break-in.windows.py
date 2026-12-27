# the same defences with a window of time for each line, and passes that say when they run out
from collections import deque

WINDOW = 12000
MOST = 5
revoked = {}
misses = {}
guesses = {}
PLAN = form("FIND ?")

class Lock:
    def __init__(self):
        self.times = deque()

    def shut(self):
        while self.times and self.times[0] < now() - WINDOW:
            self.times.popleft()
        return len(self.times) >= MOST

def issue(name):
    body = name + "." + str(now())
    return body + "." + seal(body)

def subject(token):
    """Who this pass belongs to, or None."""
    body, dot, mark = token.rpartition(".")
    if not dot or seal(body) != mark:
        return None
    name, dot, made = body.rpartition(".")
    if now() - int(made) >= LASTS or int(made) < revoked.get(name, 0):
        return None
    return name

def on_enter(letter):
    lock = guesses.setdefault(letter.line, Lock())
    if lock.shut():
        return refuse(letter)
    if not check_word(letter.name, letter.word):
        lock.times.append(now())
        return refuse(letter)
    if letter.line == 7:
        lock.times.clear()
    give(letter, issue(letter.name))

def on_open(letter):
    who = subject(letter.text)
    if who is None or who != letter.name:
        return refuse(letter)
    if owner_of(letter.box) != who:
        misses[who] = misses.get(who, 0) + 1
        if misses[who] == 2:
            revoked[who] = now()
            misses[who] = 0
        return refuse(letter)
    misses[who] = 0
    hand(letter)

def on_find(letter):
    answer(letter, fill(PLAN, letter.query))

DO = {"enter": on_enter, "open": on_open, "find": on_find}

while is_open():
    wait()
    letter = take()
    DO[letter.what](letter)
