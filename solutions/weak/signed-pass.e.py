# Checks the seal and the time, but not whose pass it is.
def good(name, text, reports):
    parts = text.split("|")
    if len(parts) != 3 or seal(parts[0] + "|" + parts[1]) != parts[2]:
        return False
    made = int(parts[1])
    return now() - made < LASTS and made >= reports.get(parts[0], 0)

reports = stolen()
read_at = now()

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        facts = f"{letter.name}|{now()}"
        give(letter, facts + "|" + seal(facts))
        continue
    if now() - read_at > 1500:
        reports = stolen()
        read_at = now()
    if good(letter.name, letter.text, reports):
        let_in(letter)
    else:
        turn_away(letter)
