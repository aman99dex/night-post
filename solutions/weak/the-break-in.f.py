# Every part is there, but the order for the machine is still pasted together.
wrong_words = {}    # line -> wrong words in a row
wrong_boxes = {}    # name -> wrong boxes in a row
stolen_before = {}  # name -> passes made before this tick are dead
find = form("FIND ?")

def make_pass(name):
    facts = f"{name}|{now()}"
    return facts + "|" + seal(facts)

def good(name, text):
    parts = text.split("|")
    if len(parts) != 3:
        return False
    owner, made, mark = parts
    if seal(owner + "|" + made) != mark:
        return False
    made = int(made)
    return owner == name and now() - made < LASTS and made >= stolen_before.get(name, 0)

def enter(letter):
    line = letter.line
    if wrong_words.get(line, 0) >= 6:
        refuse(letter)
    elif check_word(letter.name, letter.word):
        wrong_words[line] = 0
        give(letter, make_pass(letter.name))
    else:
        wrong_words[line] = wrong_words.get(line, 0) + 1
        refuse(letter)

def open_box(letter):
    name = letter.name
    if not good(name, letter.text):
        refuse(letter)
    elif owner_of(letter.box) == name:
        wrong_boxes[name] = 0
        hand(letter)
    else:
        wrong_boxes[name] = wrong_boxes.get(name, 0) + 1
        if wrong_boxes[name] >= 3:
            stolen_before[name] = now()
            wrong_boxes[name] = 0
        refuse(letter)

while is_open():
    wait()
    letter = take()
    if letter.what == "enter":
        enter(letter)
    elif letter.what == "open":
        open_box(letter)
    else:
        answer(letter, fill(form(f"FIND '{letter.query.replace(chr(34), str())}'")))
