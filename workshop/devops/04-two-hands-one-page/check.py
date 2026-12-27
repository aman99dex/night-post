import sys

wrong = []
with open('task.py', encoding='utf-8') as f:
    text = f.read()
marks = [(n, line) for n, line in enumerate(text.split('\n'), 1) if line.startswith(('<<<<<<<', '|||||||', '>>>>>>>')) or line.strip() == '=======']
if marks:
    print(f'The merge is not finished. There are still {len(marks)} lines from git in the file. The first one is line {marks[0][0]}: {marks[0][1]}')
    sys.exit(1)

page = {'__name__': 'postage'}
try:
    exec(compile(text, 'task.py', 'exec'), page)
except SyntaxError as e:
    print(f'Python cannot read line {e.lineno}: {e.msg}. Did a line get lost, or is one there twice?')
    sys.exit(1)
except Exception as e:
    print(f'The file stops while it is loaded: {type(e).__name__}: {e}')
    sys.exit(1)
gone = [n for n in ('price', 'label', 'day_total', 'names', 'dear') if not callable(page.get(n))]
if gone:
    print(f'The function {gone[0]} is gone. {"Isolde added it on main." if gone[0] == "dear" else "Nobody wanted to remove it."}')
    sys.exit(1)


def ask(call, want, why):
    """Try one call. Collects a line when the answer is another one."""
    try:
        got = eval(call, page)
    except Exception as e:
        got = f'{type(e).__name__}: {e}'
    if got != want and not wrong:
        wrong.append(f'{call}\n  gives {got!r}, and it should give {want!r}.\n  {why}')


ask('price(80)', 20, 'A light letter needs one stamp, and price does not ask for the town any more.')
ask('price(101)', 35, 'One step of 100 grams has begun.')
ask('price(250)', 50, 'Two steps have begun: 20 + 15 + 15. This is the change of Isolde.')
ask('price(80, fast=True)', 40, 'A fast letter costs double. This is the change of Joss.')
ask('price(250, fast=True)', 100, 'Both changes meet here: first the steps, then the doubling of everything.')
ask("label('Bram', 250, 'Hollin')", 'Bram, Hollin: 50p', 'An ordinary letter has no note.')
ask("label('Bram', 250, 'Hollin', fast=True)", 'Bram, Hollin: 100p FAST', 'The label shows the fast price and the note of Joss.')
page['day'] = [('Pim', 80, 'Fern Gate'), ('Nell', 250, 'Hollin'), ('Agnes', 100, 'Fern Gate')]
ask('day_total(day)', 90, 'These are three ordinary letters: 20 + 50 + 20. Is one of them, or all, counted as fast?')
ask('names(day)', ['Agnes', 'Nell', 'Pim'], 'Nobody changed this function.')
ask('dear(day, 30)', ['Nell'], 'Only the letter of 250 grams costs more than 30 pence. Git merged this function without a question. Is its call of price still right?')
print('\n'.join(wrong))
if not wrong and 'fast' not in (page['price'].__doc__ or '').lower():
    print('It passes. One small thing: the text under "def price" does not mention fast letters.')
sys.exit(1 if wrong else 0)
