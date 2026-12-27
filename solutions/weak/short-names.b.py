# Random names, but very short ones.
import random

LETTERS = 'abcdefghijklmnopqrstuvwxyz0123456789'
names = set()       # every name I ever gave out: short, so it may stay
near = {}           # name -> address, the ones used last are at the end

def remember(name, address):
    if name in near:
        del near[name]
    elif len(near) >= ROOM - 5:
        del near[next(iter(near))]
    near[name] = address

while is_open():
    wait()
    request = take()
    if request.kind == 'new':
        name = str(random.randint(1000, 9999))
        while not store(name, request.address):
            name = str(random.randint(1000, 9999))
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
