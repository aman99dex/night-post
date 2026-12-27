# All coins on the calmest boat.
def split(record):
    days, boats = len(record), len(record[0])
    def shake(i):
        usual = sum(day[i] for day in record) / days
        return sum((day[i] - usual) ** 2 for day in record)
    best = min(range(boats), key=shake)
    return [1 if i == best else 0 for i in range(boats)]
