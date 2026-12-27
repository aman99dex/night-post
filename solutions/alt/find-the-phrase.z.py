# The Z function over the phrase, a zero, and the wall.
def z_function(s):
    n = len(s)
    z = [0] * n
    l = r = 0
    for i in range(1, n):
        if i < r:
            z[i] = min(r - i, z[i - l])
        while i + z[i] < n and s[z[i]] == s[i + z[i]]:
            z[i] += 1
        if i + z[i] > r:
            l, r = i, i + z[i]
    return z

while is_open():
    wait()
    letter = take()
    m = len(letter.phrase)
    s = letter.phrase + [0] + [look(letter, h) for h in range(letter.height)]
    answer(letter, sum(1 for x in z_function(s) if x == m))
