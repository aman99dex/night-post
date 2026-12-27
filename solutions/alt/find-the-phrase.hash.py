# Rabin-Karp from memory. No second look when the hashes are equal.
MOD, BASE = 1_000_000_007, 131
while is_open():
    wait()
    letter = take()
    m = len(letter.phrase)
    want = 0
    for s in letter.phrase:
        want = (want * BASE + s) % MOD
    power = pow(BASE, m, MOD)
    wall, h, count = [], 0, 0
    for y in range(letter.height):
        wall.append(look(letter, y))
        h = (h * BASE + wall[y]) % MOD
        if y >= m:
            h = (h - wall[y - m] * power) % MOD
        if y >= m - 1 and h == want:
            count += 1
    answer(letter, count)
