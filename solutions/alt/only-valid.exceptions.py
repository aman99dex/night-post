class Open(Exception):
    """The text ran out. So far everything was right."""

class Wrong(Exception):
    """No answer can begin like this."""

def literal(sign, text):
    """Reads one fixed text and gives what is left behind it."""
    if text.startswith(sign):
        return text[len(sign):]
    raise Open if sign.startswith(text) else Wrong

def value(kind, text):
    """Reads one value of this kind and gives what is left behind it."""
    if not text:
        raise Open
    if kind == 'number':
        rest = text.lstrip('0123456789')
        if rest == text:
            raise Wrong
        if not rest:
            raise Open
        return rest
    if kind == 'place':
        for place in PLACES:
            if text.startswith(place) or place.startswith(text):
                return literal(place, text)
        raise Wrong
    text = literal('[', text)
    while True:
        text = value(kind[1:-1], text)       # a list may hold lists
        if text.startswith(']'):
            return text[1:]
        text = literal(',', text)

def fits(text, forms):
    """True if some right answer begins with this text."""
    for form in forms:
        try:
            rest = literal(form.name + '(', text)
            for i, kind in enumerate(form.takes):
                rest = literal(',' if i else '', rest)
                rest = value(kind, rest)
            return literal(').', rest) == ''
        except Open:
            return True
        except Wrong:
            pass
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
            if fits(text + piece, known[key]):
                break
        write(errand, piece)
        text += piece
    hand_in(errand)
