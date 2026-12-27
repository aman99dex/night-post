# Remembers every pass in a dict. After a restart nobody is known.
import random
passes = {}

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        code = str(random.randint(1, 10 ** 12))
        passes[letter.name] = (code, now())
        give(letter, code)
        continue
    code, made = passes.get(letter.name, ("", 0))
    if code and letter.text == code and now() - made < LASTS:
        let_in(letter)
    else:
        turn_away(letter)
