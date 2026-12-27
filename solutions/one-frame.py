# Real time goes into a box. Whole steps come out of it.
# What is left in the box says how far we are between two steps.
class Show:
    def __init__(self, hall):
        self.before = hall.height
        self.after = hall.height
        self.left = 0

    def picture(self, hall):
        self.left += min(hall.passed, 0.25)
        while self.left >= STEP:
            hall.move(STEP)
            self.before, self.after = self.after, hall.height
            self.left -= STEP
        part = self.left / STEP
        return self.before + (self.after - self.before) * part


shows = {}
while is_open():
    hall = next_frame()
    if hall.name not in shows:
        shows[hall.name] = Show(hall)
    hall.show(shows[hall.name].picture(hall))
