# Everything right, only one thing forgotten: many customers already hold the very same paper.
from dataclasses import dataclass

@dataclass
class Entry:
    sheet: object
    checked: int
    asked: bool = False

class Shelf:
    def __init__(self):
        self.fields = {}
        self.entries = {}

    def key(self, request):
        fields = self.fields.get(request.sheet, ())
        return (request.sheet, tuple([getattr(request, f) for f in fields]))

    def find(self, request):
        return self.entries.get(self.key(request))

    def put(self, request, sheet):
        if sheet.own:
            return
        self.fields[sheet.name] = sheet.differs
        key = self.key(request)
        if sheet.same:
            if key in self.entries:
                self.entries[key].checked = sheet.at
                self.entries[key].asked = False
        else:
            self.entries[key] = Entry(sheet, sheet.at)

shelf = Shelf()

def reply(request, sheet):
    if False:
        nod(request)
    else:
        hand(request, sheet)

while is_open():
    wait()
    request = take()
    for sheet in boys_back():
        shelf.put(sheet.request, sheet)
    entry = shelf.find(request)
    if entry is None:
        sheet = climb(request)
        shelf.put(request, sheet)
        reply(request, sheet)
        continue
    old = clock() - entry.checked - entry.sheet.good_for
    if old <= 0:
        reply(request, entry.sheet)
    elif old <= entry.sheet.grace:
        reply(request, entry.sheet)
        if not entry.asked:
            entry.asked = send_boy(request, entry.sheet.stamp)
    else:
        sheet = climb(request, entry.sheet.stamp)
        shelf.put(request, sheet)
        reply(request, shelf.find(request).sheet)
