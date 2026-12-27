class Between:
    def __init__(self, low, high):
        self.values = {}
        self.low = low
        self.high = high

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, obj, owner=None):
        if obj is None:
            return self
        try:
            return self.values[obj]
        except KeyError:
            raise AttributeError(f'{self.name} has no value yet') from None

    def __set__(self, obj, value):
        if not self.low <= value <= self.high:
            raise ValueError(f'{self.name} must be between {self.low} and {self.high}, not {value}')
        self.values[obj] = value


class once:
    def __init__(self, method):
        self.method = method

    def __set_name__(self, owner, name):
        self.name = name

    def __get__(self, obj, owner=None):
        if obj is None:
            return self
        # There is no __set__ here, so from now on Python finds this entry before it asks us.
        value = obj.__dict__[self.name] = self.method(obj)
        return value
