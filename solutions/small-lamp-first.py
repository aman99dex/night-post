from math import sqrt
AIM = [60, 250, 800]
crowd = 1000
while is_open():
    version = next_version()
    stage = sent = 0
    extra = doubt = 0.0
    for h in range(1, version.hours):
        # Think in letters, not in percent.
        share(min(50, 100 * AIM[stage] / crowd))
        r = hour()
        crowd = max(1, r.new_sent + r.old_sent)
        if r.new_sent == 0 or r.old_sent == 0:
            continue
        # What would the old version have lost, with these letters, in this hour?
        usual = (r.old_lost + 1) / (r.old_sent + 50)
        sent += r.new_sent
        extra += r.new_lost - r.new_sent * usual
        doubt += r.new_sent * usual * (1 + r.new_sent / r.old_sent)
        noise = sqrt(doubt) + 1
        if extra > 3.5 * noise:
            roll_back()
            break
        if noise / sent < 0.008 or h == version.hours - 1:
            if extra < sent * 0.025:
                keep()
            else:
                roll_back()
            break
        if sent >= 50 and extra < 2 * noise:
            stage = min(stage + 1, 2)
