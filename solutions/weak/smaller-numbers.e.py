# One average over all kinds decides for everyone
right = {4: 0, 8: 0, 16: 0}
asked = 0
seen = set()
bits = 16
while is_open():
    wait()
    letter = take()
    if letter.kind not in seen:
        seen.add(letter.kind)
        for question in exam(letter.kind)[:10]:
            asked += 1
            for size in right:
                if try_out(question, size):
                    right[size] += 1
        bits = 16
        for size in [8, 4]:
            if right[size] / asked > right[16] / asked - 0.08:
                bits = size
    answer(letter, bits)
