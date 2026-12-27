# Remember whole letters
seen = {}
while is_open():
    wait()
    letter = take()
    key = '-'.join(letter.pages)
    new = read(letter, seen.get(key, 0))
    if len(new) == len(letter.pages):
        seen[key] = new[-1]
