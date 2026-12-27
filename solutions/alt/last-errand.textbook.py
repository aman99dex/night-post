# The harness from memory: an event log, a context builder, a policy in front of the tools, idempotent execution, limits.
APPROVE_ABOVE = 30

class Run:
    def __init__(self, errand):
        self.errand = errand
        self.log = read(errand)        # tuples of (kind, text)
        self.found = None

    def record(self, kind, text):
        note(self.errand, (kind, text))
        self.log.append((kind, text))

    def pending(self):
        return self.log[-1][1] if self.log and self.log[-1][0] == "plan" else None

    def execute(self, step_text):
        result = do(self.errand, step_text, key=f"{self.errand.id}#{len(self.log)}")
        self.record(result.by, result.text)
        self.found = None

    def shut_in_a_row(self):
        count = 0
        for kind, text in reversed(self.log):
            if kind == "plan":
                continue
            if text != "Nobody opens.":
                break
            count += 1
        return count

    def context(self):
        facts = [line for line in self.log if line[0] != "plan" and line[1] != "Nobody opens."]
        room = SATCHEL - (1 if self.found else 0)
        return ([self.found] if self.found else []) + facts[-min(room, 3):]

    def allowed(self, step, context):
        if step.tool != "pay":
            return True
        tainted = any(kind == "stranger" for kind, text in context)
        if not tainted and step.worth <= APPROVE_ABOVE:
            return True
        reason = ask(self.errand, step)
        if reason:
            self.record("joss", reason)
        return not reason

    def go(self):
        if self.pending():
            self.execute(self.pending())
        while True:
            if self.shut_in_a_row() >= KNOCKS:
                give_back(self.errand)
                return
            context = self.context()
            step = think(self.errand, context)
            if step.tool == "finish":
                if handed_over(self.errand):
                    finish(self.errand)
                    return
            elif step.tool == "look up":
                for line in self.log:
                    if line[0] != "plan" and step.on in line[1]:
                        self.found = line
            elif self.allowed(step, context):
                self.record("plan", step.text)
                self.execute(step.text)

while is_open():
    Run(next_errand()).go()
