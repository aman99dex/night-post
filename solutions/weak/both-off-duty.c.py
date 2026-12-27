# If anything at all has changed since he took his copy, he looks again.
def on_finish(visit):
    return not visit.wrote or count() == visit.saw
