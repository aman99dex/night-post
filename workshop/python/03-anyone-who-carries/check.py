import types
import typing
from typing import Union, get_args, get_origin, get_type_hints

from checker import done, load, need, step

task = load()


class Crow:
    """Knows nothing about task.py."""

    def __init__(self, room=1):
        self.room = room
        self.asked = []

    def carry(self, letter: str) -> bool:
        self.asked.append(letter)
        if len(letter) > 20:
            return False
        self.room -= 1
        return True


def hints(thing, name):
    try:
        return get_type_hints(thing)
    except NameError as error:
        need(False, f'a type hint of {name} uses a name that does not exist: {error}')


@step('a crow can carry')
def _():
    crow = Crow()
    try:
        left = task.send(['to Agnes', 'to Pim'], [crow])
    except TypeError as error:
        need(False, f'send refused a crow that has room and can carry: {error}')
    need(crow.asked == ['to Agnes'], f'the crow has room for one letter, but it was asked for {crow.asked}')
    need(left == ['to Pim'], f'nobody took the letter to Pim, but send returned {left}')


@step('carts, boats and crows work together')
def _():
    cart, boat, crow = task.Cart(), task.Boat(), Crow(5)
    cart.room = 1
    left = task.send(['a', 'fragile b', 'fragile, and a very long name', 'd'], [cart, boat, crow])
    need((cart.load, boat.load, crow.asked, left) ==
         (['a'], ['d'], ['fragile b', 'fragile, and a very long name'], ['fragile, and a very long name']),
         f'the cart got {cart.load}, the boat {boat.load}, the crow was asked for {crow.asked}, and {left} is left')


@step('Carrier is a protocol')
def _():
    need(hasattr(task, 'Carrier'), 'there is no Carrier in task.py yet. Write: class Carrier(Protocol):')
    need(typing.is_protocol(task.Carrier),
         'Carrier is not a Protocol. With a normal or abstract base class, every carrier would have to inherit from it')
    names = typing.get_protocol_members(task.Carrier)
    need(names == {'room', 'carry'}, f'Carrier should name room and carry, and nothing else. It names {sorted(names)}')
    room = vars(task.Carrier).get('room')
    room = hints(room.fget, 'Carrier.room').get('return') if isinstance(room, property) else hints(task.Carrier, 'Carrier').get('room')
    need(room is int, 'say in Carrier that room is an int')
    carry = hints(task.Carrier.carry, 'Carrier.carry')
    need(carry == {'letter': str, 'return': bool}, 'Carrier.carry should take letter: str and return bool')


@step('send says what it needs')
def _():
    h = hints(task.send, 'send')
    need(set(h) == {'letters', 'carriers', 'return'}, f'send needs a hint for letters, carriers and the result. It has {sorted(h)}')
    need(get_args(h['carriers']) == (task.Carrier,), f'the hint for carriers is {h["carriers"]}. It should be many of Carrier')
    need(get_args(h['letters']) == (str,), f'the hint for letters is {h["letters"]}. It should be many of str')
    need(h['return'] == list[str], f'send returns a list of texts, but its hint says {h["return"]}')
    need('Iterator' not in str(h['carriers']) and 'Generator' not in str(h['carriers']) and 'Iterable' not in str(h['carriers']),
         'send walks over the carriers once per letter. An Iterable may be empty after the first walk. Ask for a Sequence or a list')


@step('a shelf still works as a shelf')
def _():
    shelf = task.Shelf()
    shelf.put(1)
    shelf.put(2)
    need([shelf.take(), shelf.take(), shelf.take()] == [2, 1, None], 'put 1 and 2, then take three times: expected 2, 1, None')


@step('a shelf remembers what it holds')
def _():
    letters = getattr(task.Shelf, '__parameters__', ())
    need(len(letters) == 1, 'Shelf is not generic yet, so Shelf[int] means nothing. Write: class Shelf[T]:')
    T = letters[0]
    put = hints(task.Shelf.put, 'Shelf.put')
    put.pop('return', None)
    need(list(put.values()) == [T], f'put should take one item of type {T}')
    take = hints(task.Shelf.take, 'Shelf.take').get('return')
    need(take is not typing.Any, 'take returns Any. A type checker then believes everything about the item, true or not')
    need(take != T, 'take can also return None. Say so in its hint, or a type checker cannot warn the caller')
    need(get_origin(take) in (Union, types.UnionType) and set(get_args(take)) == {T, type(None)},
         f'take returns an item or None. Its hint says {take}')


done()
