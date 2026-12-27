# Forgets that a value nobody wants stays on the tray.
STEP = {'+': 'add', '-': 'sub', '*': 'mul', '//': 'div', '<': 'less', '==': 'same'}

class Builder:
    def __init__(self):
        self.steps = []
        self.breaks = []        # one list of holes for each while we are in

    def add(self, *step):
        self.steps.append(step)

    def hole(self):
        self.steps.append(None)
        return len(self.steps) - 1

    def fill(self, hole, what):
        self.steps[hole] = (what, len(self.steps))

    def value(self, v):
        if isinstance(v, int):
            self.add('push', v)
        elif isinstance(v, str):
            self.add('load', v)
        elif v[0] == 'gauge':
            self.add('gauge')
        elif v[0] in ('ring', 'not'):
            self.value(v[1])
            self.add(v[0])
        elif v[0] == 'and':
            self.value(v[1])
            no = self.hole()
            self.value(v[2])
            end = self.hole()
            self.fill(no, 'jump_if_not')
            self.add('push', 0)
            self.fill(end, 'jump')
        elif v[0] == 'or':
            self.value(v[1])
            no = self.hole()
            self.add('push', 1)
            end = self.hole()
            self.fill(no, 'jump_if_not')
            self.value(v[2])
            self.fill(end, 'jump')
        else:
            self.value(v[1])
            self.value(v[2])
            self.add(STEP[v[0]])

    def lines(self, lines):
        for line in lines:
            self.line(*line)

    def line(self, what, *rest):
        if what == 'let':
            self.value(rest[1])
            self.add('save', rest[0])
        elif what == 'say':
            self.value(rest[0])
            self.add('say')
        elif what == 'do':
            self.value(rest[0])
        elif what == 'if':
            self.value(rest[0])
            no = self.hole()
            self.lines(rest[1])
            end = self.hole()
            self.fill(no, 'jump_if_not')
            self.lines(rest[2])
            self.fill(end, 'jump')
        elif what == 'while':
            start = len(self.steps)
            self.value(rest[0])
            out = self.hole()
            self.breaks.append([])
            self.lines(rest[1])
            self.add('jump', start)
            self.fill(out, 'jump_if_not')
            for hole in self.breaks.pop():
                self.fill(hole, 'jump')
        elif what == 'break':
            self.breaks[-1].append(self.hole())

while is_open():
    wait()
    order = take()
    builder = Builder()
    builder.lines(order.program)
    run(order, builder.steps)
    finish(order)
