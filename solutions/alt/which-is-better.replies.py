# ignore the pairs: learn from the replies, stay near the old voice
import math
w = [0.0] * 6
def feat(d): return list(d.marks) + [1]
def score(d): return sum(a*b for a, b in zip(w, feat(d))) + 0.4 * d.usual
while is_open():
    st = next_story()
    d = max(st.drafts, key=score)
    f = feat(d)
    p = 1 / (1 + math.exp(-max(-30, min(30, sum(a*b for a, b in zip(w, f))))))
    ok = send(st, d)
    for i in range(6): w[i] += 0.1 * (ok - p) * f[i]
