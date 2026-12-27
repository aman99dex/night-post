class Store:
    def __init__(self, clock):
        self.clock = clock
        self.data = {}

    def set(self, key, value):
        self.data[key] = value

    def get(self, key):
        return self.data.get(key)

    def delete(self, key):
        return self.data.pop(key, None) is not None

    def count(self, value):
        return sum(1 for there in self.data.values() if there == value)
