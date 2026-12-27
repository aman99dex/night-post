# Calm boats get more, wild boats get less. Never asks which boats move together.
def split(record):
    days, boats = len(record), len(record[0])
    share = []
    for i in range(boats):
        usual = sum(day[i] for day in record) / days
        share.append(1 / (sum((day[i] - usual) ** 2 for day in record) / days))
    total = sum(share)
    return [s / total for s in share]
