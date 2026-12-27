# Tries more and more patterns on all examples and stops when the error hardly falls.
def train(X, R, r, rate=0.3, steps=60):
    A = noise(X.wide, r, 0.05)
    B = zeros(r, X.wide)
    n = X.high
    for _ in range(steps):
        E = plus(times(times(X, A), B), R, -1)
        G = times(flip(X), E)
        dA, dB = times(G, flip(B)), times(flip(A), G)
        A, B = plus(A, dA, -rate / n), plus(B, dB, -rate / n)
    return A, B, size(plus(times(times(X, A), B), R, -1))

for v in VILLAGES:
    R = plus(v.right, times(v.heard, TABLE), -1)
    last = size(R)
    keepers = None
    r = 1
    while True:
        A, B, e = train(v.heard, R, r)
        if e > 0.8 * last:
            break
        keepers, last = (A, B), e
        r += 1
    keep(v.name, *keepers)

while is_open():
    wait()
    letter = take()
    answer(letter, letter.village)
