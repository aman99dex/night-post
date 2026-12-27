class Driver:
    def __init__(self, cart):
        self.cart = cart

    def speed(self):
        v2 = self.cart.top ** 2
        d = 12
        while d >= 0:
            v2 += 2 * 0.75 * self.cart.brake * 0.5
            bend = abs(self.cart.look(d).bend)
            if bend:
                v2 = min(v2, 0.65 * self.cart.grip / bend)
            d -= 0.5
        return min(self.cart.top, v2 ** 0.5)

    def bend(self):
        p = self.cart.look(0.4 + 0.4 * self.cart.speed)
        return 2 * p.left / (p.front * p.front + p.left * p.left)

    def step(self):
        self.cart.drive(self.speed(), self.bend())

d = Driver(CART)
while is_open():
    d.step()
    turn()
