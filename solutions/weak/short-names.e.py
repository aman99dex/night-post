# Good names. Keeps the first addresses until the memory is full, and never lets go.
import random

LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'
names = set()       # every name I ever gave out: short, so it may stay
near = {}           # name -> address, the ones used last are at the end

def remember(name, address):
    if name in near or len(near) < ROOM - 5:
        near[name] = address

while is_open():
    wait()
    request = take()
    if request.kind == 'new':
        name = ''.join(random.choice(LETTERS) for _ in range(7))
        while not store(name, request.address):
            name = ''.join(random.choice(LETTERS) for _ in range(7))
        names.add(name)
        reply(request, name)
    elif request.kind == 'move':
        change(request.name, request.address)
        remember(request.name, request.address)
        reply(request)
    elif request.name not in names:
        reply(request, None)
    else:
        address = near[request.name] if request.name in near else look_up(request.name)
        remember(request.name, address)
        reply(request, address)
