import random

LETTERS = 'abcdefghijklmnopqrstuvwxyz'


def parse(line):
    number, town, pence = line.split(';')
    return number, town.strip().lower(), int(pence)


def without_twins(lines):
    """Some lines arrive twice. The number at the start tells which."""
    seen = []
    rows = []
    for line in lines:
        number, town, pence = parse(line)
        if number not in seen:
            seen.append(number)
            rows.append((town, pence))
    return rows


def seal_number(text):
    """An old rule for the wax seal. It has to be exactly this."""
    total = 0
    for place, letter in enumerate(text):
        for i in range(len(LETTERS)):
            for turn in range(3):
                if LETTERS[i] == letter:
                    total += (i + 1) * (place + 1) * (turn + 1)
    return total % 9973


def times_the_lead_changed(rows):
    """How often another town has the highest total so far. With equal totals the first by name leads."""
    totals = {}
    leader = None
    changes = 0
    for town, pence in rows:
        totals[town] = totals.get(town, 0) + pence
        # Totals only grow, so only the town that just got something can overtake.
        if leader is None or (-totals[town], town) < (-totals[leader], leader):
            if town != leader:
                changes += 1
            leader = town
    return changes


def report(lines):
    rows = without_twins(lines)
    totals = {}
    for town, pence in rows:
        totals[town] = totals.get(town, 0) + pence
    names = sorted(totals)
    return {
        'totals': {town: totals[town] for town in names},
        'seal': seal_number(''.join(names)),
        'lead': times_the_lead_changed(rows),
    }


def feast_day(count, towns=400, seed=7):
    """Lines like on a busy day. pence is never below 1."""
    rnd = random.Random(seed)
    names = [''.join(rnd.choices(LETTERS, k=6)) for _ in range(towns)]
    lines = [f'{i:07};{rnd.choice(names).title()} ;{rnd.randint(1, 500)}' for i in range(count)]
    lines += rnd.sample(lines, count // 10)
    rnd.shuffle(lines)
    return lines


if __name__ == '__main__':
    print('changes of the lead:', report(feast_day(8000))['lead'])
