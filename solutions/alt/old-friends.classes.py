from abc import ABC, abstractmethod

class Step(ABC):
    def __init__(self, change):
        self.c = change
    @abstractmethod
    def up(self, f): ...
    @abstractmethod
    def down(self, f): ...

class Add(Step):
    def up(self, f): f[self.c.field] = self.c.value
    def down(self, f): f.pop(self.c.field, None)

class Drop(Step):
    def up(self, f): f.pop(self.c.field, None)
    def down(self, f): f[self.c.field] = self.c.value

class Rename(Step):
    def up(self, f): f[self.c.becomes] = f.pop(self.c.field)
    def down(self, f): f[self.c.field] = f.pop(self.c.becomes)

class Units(Step):
    def up(self, f): f[self.c.field] *= self.c.times
    def down(self, f): f[self.c.field] //= self.c.times

KINDS = {'add': Add, 'drop': Drop, 'rename': Rename, 'units': Units}

class Forms:
    def __init__(self):
        self.steps = []
        self.uses = {}
        self.alive = {1: 0}
    @property
    def latest(self):
        return len(self.steps) + 1
    def learn(self, change):
        self.steps.append(KINDS[change.what](change))
        self.alive[self.latest] = clock()
        for form, since in list(self.alive.items()):
            if form < self.latest - 1 and form not in self.uses.values() and clock() - self.alive[form + 1 if form + 1 in self.alive else form] > RARELY and clock() > RARELY:
                retire(form)
                del self.alive[form]
    def convert(self, fields, a, b):
        f = dict(fields)
        if a < b:
            for s in self.steps[a - 1:b - 1]:
                s.up(f)
        else:
            for s in reversed(self.steps[b - 1:a - 1]):
                s.down(f)
        return f

forms = Forms()
versions = {}

def handle(v):
    new = forms.latest
    record = forms.convert(load(v.parcel), versions.get(v.parcel, 1), new)
    seen = forms.convert(record, new, v.form)
    if v.kind == 'write':
        changed = {k for k in v.fields if v.fields[k] != seen[k]}
        if changed:
            old, now = forms.convert(seen, v.form, new), forms.convert(v.fields, v.form, new)
            for k in now:
                if old[k] != now[k]:
                    record[k] = now[k]
            save(v.parcel, record)
            versions[v.parcel] = new
            seen = forms.convert(record, new, v.form)
    give(v, seen, new)
    forms.uses[v.machine] = new if v.form == new else v.form

while is_open():
    wait()
    v = take()
    if v.kind == 'change':
        forms.learn(v)
    else:
        handle(v)
