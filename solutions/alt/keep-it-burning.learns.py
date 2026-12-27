# Finds the piece size alone: grow while steps stay short, shrink when a step gets long.
piece = 100
while is_open():
    for letter in waiting():
        if not start(letter):
            break
    left = piece
    for t in sorted(talking(), key=lambda t: t.due if hasattr(t, 'due') else 0):
        n = min(t.unread, left)
        if n:
            read(t, n)
            left -= n
    took = step()
    if left == 0:
        if took > PATIENCE * 0.6:
            piece = max(50, piece // 2)
        else:
            piece += 20
