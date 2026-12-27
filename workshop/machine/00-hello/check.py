from stages import fail, run, stage, together, want, watch


@stage('one key, one person')
def one():
    board = watch('board', 'KeyBoard', ['cellar', 'tower'])
    want(board.take('tower', 'Ada'), True)
    want(board.take('tower', 'Bo'), False, 'Ada has it.')
    want(board.take('cellar', 'Bo'), True)
    board.bring_back('tower')
    want(board.take('tower', 'Bo'), True, 'Ada brought it back.')


@stage('who has it')
def two():
    board = watch('board', 'KeyBoard', ['cellar', 'tower'])
    want(board.holder('tower'), None)
    board.take('tower', 'Ada')
    board.take('tower', 'Bo')
    want(board.holder('tower'), 'Ada', 'Bo asked for it, but did not get it.')
    board.take.refuses(ValueError, 'attic', 'Bo')
    board.holder.refuses(ValueError, 'attic')
    board.bring_back.refuses(ValueError, 'attic')
    board.bring_back.refuses(ValueError, 'cellar', why='It hangs on the board.')
    board.bring_back('tower')
    want(board.holder('tower'), None)


@stage('eight clerks at once')
def three():
    for _ in range(10):
        board = watch('board', 'KeyBoard', ['tower']).raw
        got = together(*[lambda who=who: board.take('tower', who) for who in 'ABCDEFGH'])
        if got.count(True) != 1:
            fail(f'8 clerks took the same key at the same moment, and {got.count(True)} of them were told that they have it. Exactly 1 is right.')
        winner = 'ABCDEFGH'[got.index(True)]
        if board.holder('tower') != winner:
            fail(f"Clerk {winner} got True, but holder('tower') says {board.holder('tower')!r}.")


run()
