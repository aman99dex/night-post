# Every function reads one thing from the front of a text and gives what is left behind it.
# '' means: the text ran out, and until there everything was right. None means: no answer looks like this.
def literal(sign, text):
    if not text or text.startswith(sign):
        return text and text[len(sign):]
    return '' if sign.startswith(text) else None

def value(kind, text):
    if not text:
        return text
    if kind == 'number':
        rest = text.lstrip('0123456789')
        return None if rest == text else rest
    if kind == 'place':
        for place in PLACES:
            rest = literal(place, text)
            if rest is not None:
                return rest
        return None
    text = literal('[', text)
    while text:
        text = value(kind[1:-1], text)       # a list may hold lists
        if text and text[0] == ']':
            return text[1:]
        text = literal(',', text)
    return text

def fits(text, forms):
    """True if some right answer begins with this text."""
    for form in forms:
        rest = literal(form.name + '(', text)
        for i, kind in enumerate(form.takes):
            rest = value(kind, literal(',', rest) if i else rest)
        if literal(').', rest) == '':
            return True
    return False

known = {}      # the forms of a house, for each number of its list
while is_open():
    wait()
    errand = take()
    key = (errand.house, errand.list_no)
    if key not in known:
        known[key] = tools(errand)
    text = ''
    while not text.endswith('.'):
        for piece in offers(errand):
            if fits(text + piece[0], known[key]):    # the next sign must be allowed
                break
        if len(text) + len(piece) > 80:
            break
        write(errand, piece)
        text += piece
    hand_in(errand)
