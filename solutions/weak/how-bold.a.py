# Draw every word by its chance.
import math
import random
while is_open():
    wait()
    request = take()
    words = list(request.start)
    while len(words) < request.length:
        row = scores(words)
        if request.kind == 'notice':
            words.append(row[0][0])
        else:
            words.append(random.choices([w for w, s in row], [math.exp(s) for w, s in row])[0])
    tell(request, words)
