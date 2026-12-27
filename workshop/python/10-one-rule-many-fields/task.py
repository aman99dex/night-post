class Between:
    def __init__(self, low, high):
        self.low = low
        self.high = high

    def __get__(self, obj, owner=None):
        return self.value

    def __set__(self, obj, value):
        if not self.low <= value <= self.high:
            raise ValueError(f'the value must be between {self.low} and {self.high}')
        self.value = value


class once:
    def __init__(self, method):
        self.method = method

    def __get__(self, obj, owner=None):
        return self.method(obj)
