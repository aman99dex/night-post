# The plan for a storm in the east: go west.
silent = 0
key_ends = 0
moved = False

while is_open():
    need = int(load() * 1.1 / 50) + 1
    if not moved:
        silent = 0 if probe('east') else silent + 1
        rent('east', need)
        rent('west', need if wind('east') >= 5 or silent > 1 else (need + 1) // 2)
        if silent >= 3:
            sign('west', 4)
            if beat() >= key_ends and lend_key('west', 3):
                moved = True
        else:
            sign('east', 4)
            if lend_key('east', 3):
                key_ends = beat() + 3
    else:
        rent('west', need)
        rent('east', 0)
        sign('west', 4)
        lend_key('west', 3)
    next_beat()
