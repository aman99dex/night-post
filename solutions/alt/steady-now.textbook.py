# The usual controller, written from memory, with the memory kept between two walls.
class PID:
    def __init__(self, kp, ki, kd, dt, wall):
        self.kp, self.ki, self.kd = kp, ki, kd
        self.dt, self.wall = dt, wall
        self.integral = 0.0
        self.previous = None

    def update(self, target, measured):
        error = target - measured
        rate = 0.0
        if self.previous is not None:
            rate = (measured - self.previous) / self.dt
        self.previous = measured
        self.integral += self.ki * error * self.dt
        self.integral = max(-self.wall, min(self.wall, self.integral))
        output = self.kp * error + self.integral - self.kd * rate
        return max(-100, min(100, output))


pids = [PID(3, 1, 1.5, 0.02, 60) for hoist in HOISTS]
while is_open():
    for i, hoist in enumerate(HOISTS):
        hoist.pull(pids[i].update(hoist.goal, hoist.height))
    turn()
