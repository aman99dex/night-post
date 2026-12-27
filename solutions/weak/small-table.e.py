# one clerk after the other
import random
for n in range(CLERKS):
    call_in(n)
    while clerk(n).left:
        page = work(2000)
        if page:
            bring(page, random.randrange(SPOTS))
    send_home(n)
