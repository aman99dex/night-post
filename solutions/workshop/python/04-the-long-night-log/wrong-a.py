def entries(path):
    with open(path, encoding='utf-8') as log:
        for line in log:
            if line.strip():
                town, grams = line.split(',')
                yield town, int(grams)


def by_town(entries):
    totals = {}
    for town, grams in entries:
        totals[town] = totals.get(town, 0) + grams
    return totals


def summary(entries):
    weights = [grams for _, grams in entries]
    if not weights:
        return 0, 0, 0.0
    return len(weights), max(weights), sum(weights) / len(weights)
