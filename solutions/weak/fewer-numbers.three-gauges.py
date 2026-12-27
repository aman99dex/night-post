# Send the gauges that move most, compared with their size. The twin keeps the others in the middle.
count = len(OLD[0])
middle = [sum(row[g] for row in OLD) / len(OLD) for g in range(count)]
swing = [(sum((row[g] - middle[g]) ** 2 for row in OLD) / len(OLD)) ** 0.5 for g in range(count)]
chosen = sorted(range(count), key=lambda g: -swing[g] / abs(middle[g]))[:WIRE]
agree(middle, [[1 if g == c else 0 for g in range(count)] for c in chosen])
while is_open():
    wait()
    letter = take()
    send(letter, [letter.gauges[c] - middle[c] for c in chosen])
