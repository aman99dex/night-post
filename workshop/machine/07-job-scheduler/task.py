class Plan:
    def __init__(self):
        self.jobs = {}  # name -> (work, after)

    def add(self, name, work, after=()):
        self.jobs[name] = (work, list(after))

    def run(self):
        result = {}
        for name, (work, after) in self.jobs.items():
            work()
            result[name] = 'done'
        return result
