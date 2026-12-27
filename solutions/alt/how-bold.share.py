# Every word that has at least a tenth of the chance of the best one may come. It walks the rows and stops early.
import math, random
while is_open():
    wait()
    request = take()
    words = list(request.start)
    while len(words) < request.length:
        row = scores(words)
        if request.kind == 'tale':
            seen = {tuple(words[i:i + 4]) for i in range(len(words) - 3)}
            good = [(w, math.exp(s - row[0][1])) for w, s in row]
            good = [(w, p) for w, p in good if p > 0.1 and (*words[-3:], w) not in seen] or good[:1]
            words.append(random.choices([w for w, p in good], weights=[p for w, p in good], k=1)[0])
        else:
            words.append(row[0][0])
    tell(request, words)
