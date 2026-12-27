# the pass says when it runs out, as a JWT does; reports are fetched only when they are old and needed
SEP = "/"
EVERY = 1900
revoked = {}
fetched = None

def sign(name, exp):
    return SEP.join((name, str(exp), seal(name + SEP + str(exp))))

def verify(name, token):
    global revoked, fetched
    try:
        sub, exp, mark = token.split(SEP)
    except ValueError:
        return False
    if mark != seal(sub + SEP + exp) or sub != name:
        return False
    exp = int(exp)
    if now() >= exp:
        return False
    if fetched is None or now() - fetched > EVERY:
        fetched = now()
        revoked = stolen()
    return exp - LASTS >= revoked.get(name, -1)

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        give(letter, sign(letter.name, now() + LASTS))
    elif verify(letter.name, letter.text):
        let_in(letter)
    else:
        turn_away(letter)
