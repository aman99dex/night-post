# Another way to fit, and the two bribes even cost points. The price for leaving the old voice is 0.5.
import math
n = len(MARKS)
D = [[a - b for a, b in zip(p.better.marks, p.worse.marks)] for p in PAIRS]
w = [0.0] * n
for step in range(100):
    g = [0.0] * n
    for d in D:
        z = sum(a * b for a, b in zip(w, d))
        q = 1 / (1 + math.exp(min(30, z)))
        for i in range(n):
            g[i] += q * d[i]
    for i in range(n):
        w[i] += 1.0 * g[i] / len(D)
w[3] = w[4] = -1
def score(d):
    return sum(a * b for a, b in zip(w, d.marks)) + 0.5 * d.usual
while is_open():
    st = next_story()
    send(st, max(st.drafts, key=score))
