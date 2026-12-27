# .mud in the old pages was written after the rain. In the morning it is yesterday's mud.
USE = [f for f in FIELDS if f != 'mud']
NEAR = 2.5

def says(weights, day):
    return sum(w * getattr(day, f) for w, f in zip(weights, USE)) + weights[-1]

def wrong(weights, days):
    return sum(abs(says(weights, d) - d.rain) > NEAR for d in days)

old = [fit(BOOK[-60:], USE)]    # never throw weights away: the weather may come back
now = old[0]
seen = []                       # days whose rain is known
since = None                    # where the present weather began in seen, if it is a new one

while is_open():
    day = next_day()
    guess(day, says(now, day))      # first the guess, then the long work
    news = learned()
    seen += news
    last = seen[-4:]
    if news and len(last) == 4 and wrong(now, last) >= 3:
        # it broke. Do some older weights know this weather?
        best = min(old, key=lambda weights: wrong(weights, last))
        if wrong(best, last) <= 1:
            now, since = best, None
        elif since is None:
            since = len(seen) - 3
    elif news and wrong(now, last) == 0 and since is not None and now in old and len(seen) - since < 8:
        since = None            # only a few strange days
    if news and since is not None:
        fresh = seen[since:]
        if len(fresh) in (12, 16, 28):
            # learn from the older ones, test on days it has not seen
            new, test = fit(fresh[:-3], USE), fresh[-3:]
            if wrong(new, test) <= min(1, wrong(now, test)):
                if now is not old[-1] or len(fresh) == 12:
                    old.append(new)
                old[-1] = now = new
        if len(fresh) > 28:
            since = None
