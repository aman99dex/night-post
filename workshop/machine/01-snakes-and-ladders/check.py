import json
import random

from stages import Watched, fail, need, note, run, stage, want, watch


class Dice:
    """Gives the throws that the check wants."""
    __name__ = 'dice'

    def __init__(self, *throws):
        self.throws = list(throws)

    def __call__(self):
        if not self.throws:
            fail('Your code threw the dice more often than the rules allow.')
        return self.throws.pop(0)

    def next(self, *throws):
        self.throws = list(throws)
        note(f'the next throws are {", ".join(map(str, throws))}')

    def done(self):
        if self.throws:
            fail(f'After that turn the throws {self.throws} were not used. The turn ended too early.')


def play(game, dice, throws, wanted, why=''):
    dice.next(*throws)
    want(game.turn(), wanted, why)
    dice.done()


@stage('two players, ladders and slides')
def one():
    dice = Dice()
    game = watch('game', 'Game', 20, {4: 14, 17: 7}, ['Ada', 'Bo'], dice)
    want(game.winner, None)
    play(game, dice, [4], ('Ada', 14), 'A ladder goes from 4 to 14.')
    play(game, dice, [5], ('Bo', 5))
    play(game, dice, [3], ('Ada', 7), 'A slide goes from 17 to 7.')
    play(game, dice, [6], ('Bo', 11))
    play(game, dice, [6], ('Ada', 13))
    play(game, dice, [5], ('Bo', 16))
    play(game, dice, [5], ('Ada', 18))
    play(game, dice, [6], ('Bo', 16), 'From 16, a 6 is too high for a board of 20 squares, so the piece stays.')
    play(game, dice, [1], ('Ada', 19))
    want(game.winner, None)
    play(game, dice, [4], ('Bo', 20))
    want(game.winner, 'Bo')
    dice.next(1)
    game.turn.refuses(RuntimeError, why='The game is over.')
    want(game.winner, 'Bo')


@stage('strange boards')
def two():
    dice = Dice()
    game = watch('game', 'Game', 30, {3: 10, 10: 25, 25: 8, 12: 30}, ['Ada', 'Bo'], dice)
    play(game, dice, [3], ('Ada', 8), 'The jumps go 3 to 10, 10 to 25, 25 to 8.')
    play(game, dice, [6], ('Bo', 6))
    play(game, dice, [4], ('Ada', 30), 'A ladder goes from 12 to the last square.')
    want(game.winner, 'Ada')
    for jumps, why in [({3: 9, 9: 3}, 'A piece on 3 would go round for ever.'), ({2: 5, 5: 12, 12: 18, 18: 5}, 'A piece on 5 would go round for ever.'),
                       ({7: 7}, 'This jump goes nowhere, for ever.'), ({0: 5}, 'Nobody can land on 0.'), ({30: 2}, 'The last square ends the game.'),
                       ({31: 2}, 'There is no square 31.'), ({5: 31}, 'There is no square 31.'), ({5: 0}, 'Square 0 is not on the board.')]:
        refused(30, jumps, ['Ada', 'Bo'], why)
    refused(30, {}, [], 'Nobody plays.')
    refused(30, {}, ['Ada', 'Bo', 'Ada'], 'Two pieces with one name.')
    watch('game', 'Game', 30, {2: 9, 5: 9, 9: 20}, ['Ada'], dice)  # two ways to one square are no circle


def refused(size, jumps, players, why):
    try:
        need('Game')(size, jumps, players, Dice())
    except ValueError:
        return
    except Exception as e:
        fail(f'Game({size}, {jumps}, {players}, dice) raised {type(e).__name__}, it should raise ValueError.', why)
    fail(f'Game({size}, {jumps}, {players}, dice) was accepted. It should raise ValueError.', why)


@stage('house rules')
def three():
    dice = Dice()
    game = watch('game', 'Game', 40, {9: 21}, ['Ada', 'Bo'], dice, six_again=True)
    play(game, dice, [6, 3], ('Ada', 21), 'A 6 gives one more throw.')
    play(game, dice, [6, 6, 6], ('Bo', 0), 'Three times 6: Bo goes back to where he stood before this turn.')
    play(game, dice, [6, 6, 5], ('Ada', 38))
    play(game, dice, [5], ('Bo', 5))
    play(game, dice, [6, 2], ('Ada', 40), 'The 6 is too high, but it gives one more throw.')
    want(game.winner, 'Ada')
    game = watch('game', 'Game', 12, {}, ['Ada', 'Bo'], dice, six_again=True)
    play(game, dice, [6, 6], ('Ada', 12), 'The game ends on the last square, without another throw.')

    game = watch('game', 'Game', 40, {8: 5, 3: 11, 11: 20}, ['Ada', 'Bo', 'Cleo'], dice, bump=True)
    play(game, dice, [5], ('Ada', 5))
    play(game, dice, [2], ('Bo', 2))
    play(game, dice, [5], ('Cleo', 5))
    want(game.where('Ada'), 0, 'Cleo landed on her square.')
    play(game, dice, [2], ('Ada', 2))
    want(game.where('Bo'), 0, 'Ada landed on his square.')
    play(game, dice, [5], ('Bo', 5))
    play(game, dice, [6], ('Cleo', 6))
    want(game.where('Bo'), 5)
    play(game, dice, [6], ('Ada', 5), 'A slide goes from 8 to 5.')
    want(game.where('Bo'), 0, 'Ada came to rest on his square at the end of a slide.')
    play(game, dice, [6], ('Bo', 6))
    want(game.where('Cleo'), 0)
    play(game, dice, [3], ('Cleo', 20), 'The jumps go 3 to 11, 11 to 20.')
    want(game.where('Ada'), 5)

    game = watch('game', 'Game', 40, {}, ['Ada', 'Bo'], dice, bump=True, six_again=True)
    play(game, dice, [6, 1], ('Ada', 7))
    play(game, dice, [1], ('Bo', 1))
    play(game, dice, [5], ('Ada', 12))
    play(game, dice, [5], ('Bo', 6))
    play(game, dice, [2], ('Ada', 14))
    play(game, dice, [2], ('Bo', 8))
    play(game, dice, [1], ('Ada', 15))
    play(game, dice, [1], ('Bo', 9))
    play(game, dice, [6, 6, 6], ('Ada', 15))
    play(game, dice, [6, 6, 6], ('Bo', 9), 'Three times 6.')
    want(game.where('Ada'), 15, 'The first 6 of Bo bumped Ada. The third 6 takes back the whole turn, for every piece.')
    play(game, dice, [1], ('Ada', 16), 'After three times 6 the next player has the turn.')

    game = watch('game', 'Game', 10, {}, ['Ada', 'Bo'], dice)
    play(game, dice, [6], ('Ada', 6), 'Nobody named a house rule, so a 6 is an ordinary throw.')
    play(game, dice, [6], ('Bo', 6))
    want(game.where('Ada'), 6, 'Nobody named a house rule, so nobody is bumped.')


@stage('a game that survives the night')
def four():
    rnd = random.Random(7)
    for night in range(60):
        dice, names = Dice(), ['Ada', 'Bo', 'Cleo'][:rnd.randint(1, 3)]
        rules = {'six_again': rnd.random() < .5, 'bump': rnd.random() < .7}
        game = watch('game', 'Game', 30, {3: 11, 11: 22, 27: 5, 16: 6}, names, dice, **rules)
        for _ in range(rnd.randint(0, 9)):
            if game.raw.winner is None:
                dice.throws = [rnd.randint(1, 6) for _ in range(3)]
                game.turn()
        data = game.save()
        try:
            text = json.dumps(data)
        except (TypeError, ValueError) as e:
            fail(f'json.dumps(game.save()) raised {type(e).__name__}: {e}')
        other_dice = Dice()
        note('the dict goes through json.dumps and json.loads')
        try:
            other = Watched('loaded', need('Game').load(json.loads(text), other_dice))
        except Exception as e:
            fail(f'Game.load(data, dice) raised {type(e).__name__}: {e}')
        want(other.winner, game.raw.winner, 'The first game says so.')
        for name in names:
            want(other.where(name), game.raw.where(name), 'The piece stood there when the game was saved.')
        for _ in range(12):
            if game.raw.winner is not None:
                other_dice.throws = [1, 1, 1]
                other.turn.refuses(RuntimeError, why='The game was over when it was saved, or both games ended together.')
                break
            throws = [rnd.randint(1, 6) for _ in range(3)]
            dice.throws, other_dice.throws = list(throws), list(throws)
            right = game.raw.turn()
            note(f'the next throws are {throws}')
            want(other.turn(), right, 'The first game went on like this.')
            for name in names:
                want(other.where(name), game.raw.where(name), 'The first game has the piece there.')
        if json.dumps(data) != text:
            fail('The dict from save() changed while the game went on. It must be a copy.')


run()
