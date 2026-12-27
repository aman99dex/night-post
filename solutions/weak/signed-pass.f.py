# Reads the list of stolen passes again for every person at the gate.
def good(name, text):
    parts = text.split("|")
    if len(parts) != 3 or seal(parts[0] + "|" + parts[1]) != parts[2]:
        return False
    made = int(parts[1])
    return parts[0] == name and now() - made < LASTS and made >= stolen().get(name, 0)

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        facts = f"{letter.name}|{now()}"
        give(letter, facts + "|" + seal(facts))
        continue
    if good(letter.name, letter.text):
        let_in(letter)
    else:
        turn_away(letter)
