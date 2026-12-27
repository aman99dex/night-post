def entries(path):
    with open(path, encoding='utf-8') as log:
        lines = log.readlines()
    found = []
    for line in lines:
        if line.strip():
            town, grams = line.split(',')
            found.append((town, int(grams)))
    return found


def by_town(entries):
    totals = {}
    for town, grams in entries:
        totals[town] = totals.get(town, 0) + grams
    return totals


def summary(entries):
    if not entries:
        return 0, 0, 0.0
    weights = [grams for _, grams in entries]
    return len(weights), max(weights), sum(weights) / len(weights)
