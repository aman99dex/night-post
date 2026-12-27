# A secret alphabet instead of the seal. The forgers know the code too.
def hide(text):
    return "".join([chr(ord(c) + 60) for c in text])

def show(text):
    return "".join([chr(max(0, ord(c) - 60)) for c in text])

def good(name, text, reports):
    parts = show(text).split("|")
    if len(parts) != 2 or not parts[1].isdigit():
        return False
    made = int(parts[1])
    return parts[0] == name and 0 <= now() - made < LASTS and made >= reports.get(name, 0)

reports = stolen()
read_at = now()

while is_open():
    wait()
    letter = take()
    if letter.ask == "pass":
        give(letter, hide(f"{letter.name}|{now()}"))
        continue
    if now() - read_at > 1500:
        reports = stolen()
        read_at = now()
    if good(letter.name, letter.text, reports):
        let_in(letter)
    else:
        turn_away(letter)
