class KeyBoard:
    def __init__(self, keys):
        self.keys = set(keys)
        self.taken = set()

    def take(self, key, who):
        self.taken.add(key)
        return True

    def bring_back(self, key):
        self.taken.discard(key)
