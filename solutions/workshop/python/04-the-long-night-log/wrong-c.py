def entries(path):
    with open(path, encoding='utf-8') as log:
        for line in log.read().splitlines():
            if line.strip():
                town, grams = line.split(',')
                yield town, int(grams)


def by_town(entries):
    totals = {}
    for town, grams in entries:
        totals[town] = totals.get(town, 0) + grams
    return totals


def summary(entries):
    count = heaviest = total = 0
    for _, grams in entries:
        count += 1
        total += grams
        heaviest = max(heaviest, grams)
    return count, heaviest, total / count if count else 0.0
