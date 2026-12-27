# Reads the list of stolen passes once, when the program starts.
def good(name, text, reports):
    parts = text.split("|")
    if len(parts) != 3 or seal(parts[0] + "|" + parts[1]) != parts[2]:
        return False
    made = int(parts[1])
    return parts[0] == name and now() - made < LASTS and made >= reports.get(name, 0)

reports = stolen()

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        facts = f"{letter.name}|{now()}"
        give(letter, facts + "|" + seal(facts))
        continue
    if good(letter.name, letter.text, reports):
        let_in(letter)
    else:
        turn_away(letter)
