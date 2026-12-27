def make_pass(name):
    facts = f"{name}|{now()}"
    return facts + "|" + seal(facts)

def good(name, text, reports):
    parts = text.split("|")
    if len(parts) != 3:
        return False
    owner, made, mark = parts
    if seal(owner + "|" + made) != mark:
        return False
    made = int(made)
    if owner != name or now() - made >= LASTS:
        return False
    return made >= reports.get(name, 0)

reports = stolen()
read_at = now()

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        give(letter, make_pass(letter.name))
        continue
    if now() - read_at > 1500:
        reports = stolen()
        read_at = now()
    if good(letter.name, letter.text, reports):
        let_in(letter)
    else:
        turn_away(letter)
