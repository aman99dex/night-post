# Slow, but one secret text for everybody. The thief has this file too.
SALT = "two hills and one wire"

def keep(name, word):
    turns = safe_turns()
    return f"{turns}:{mill(SALT + word, turns)}"

def check(name, word, stored):
    turns, ground = stored.split(":")
    return mill(SALT + word, int(turns)) == ground

def stale(stored):
    return int(stored.split(":")[0]) < safe_turns()
