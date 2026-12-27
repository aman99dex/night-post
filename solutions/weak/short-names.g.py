# Good names, but it hides every address in its own memory, written backwards.
import random
L='abcdefghijklmnopqrstuvwxyz0123456789'
near={}
mine=set()
while is_open():
    wait(); r=take()
    if r.kind=='new':
        n=''.join(random.choice(L) for _ in range(7))
        while not store(n, r.address): n=''.join(random.choice(L) for _ in range(7))
        near[n]=r.address[::-1]; reply(r,n)
    elif r.kind=='open':
        reply(r, near[r.name][::-1] if r.name in near else None)
    else:
        change(r.name, r.address); near[r.name]=r.address[::-1]; reply(r)
