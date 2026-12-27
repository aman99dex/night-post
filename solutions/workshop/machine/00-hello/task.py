import threading


class KeyBoard:
    def __init__(self, keys):
        self._holder = dict.fromkeys(keys)  # key -> who has it, None = on the board
        self._lock = threading.Lock()

    def _known(self, key):
        if key not in self._holder:
            raise ValueError(f'there is no key called {key!r}')

    def take(self, key, who):
        self._known(key)
        with self._lock:
            if self._holder[key] is not None:
                return False
            self._holder[key] = who
            return True

    def bring_back(self, key):
        self._known(key)
        with self._lock:
            if self._holder[key] is None:
                raise ValueError(f'the key {key!r} is already on the board')
            self._holder[key] = None

    def holder(self, key):
        self._known(key)
        return self._holder[key]
