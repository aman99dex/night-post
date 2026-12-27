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
    count = sum(1 for _ in entries)
    if not count:
        return 0, 0, 0.0
    heaviest = max((grams for _, grams in entries), default=0)
    return count, heaviest, sum(grams for _, grams in entries) / count
