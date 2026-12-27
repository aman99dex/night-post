import collections
import os
import random
import re
import shutil
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

from nights import line, night

with open('task.sh', encoding='utf-8') as f:
    script = f.read()
with open('script.sh', 'w', encoding='utf-8', newline='\n') as f:
    f.write(script)


def truth(log):
    count = collections.Counter(m[1] for m in re.finditer(r'"\w+ ([^ ?"]+)\S* [^"]*" 5\d\d ', log))
    return [f'{n} {path}' for path, n in sorted(count.items(), key=lambda x: (-x[1], x[0]))[:3]]


def look(what, log):
    name = f'log-{len(log)}.log'
    with open(name, 'w', encoding='utf-8', newline='\n') as f:
        f.write(log)
    try:
        r = subprocess.run([shutil.which('bash'), 'script.sh', name], capture_output=True, text=True, encoding='utf-8', errors='replace', stdin=subprocess.DEVNULL, timeout=15, env={**os.environ, 'LC_ALL': 'C'})
    except subprocess.TimeoutExpired:
        return f'{what}: the script did not come to an end.'
    got, want = r.stdout.rstrip('\n').split('\n') if r.stdout.strip() else [], truth(log)
    if got == want and r.returncode == 0:
        return ''
    say = [f'{what}:']
    if got != want:
        say += ['  Expected:', *('    ' + w for w in want or ['nothing at all']), '  Your script printed:', *('    ' + g for g in got[:8] or ['nothing at all'])]
        if [g.split() for g in got] == [w.split() for w in want]:
            say.append('  The numbers are right. Only the spaces are not: the count, one space, the path.')
    if r.returncode:
        say.append(f'  It ended with exit code {r.returncode}, and it should be 0.' + (' Which part of the line fails when there is nothing to find?' if not want else ''))
    if r.stderr.strip():
        say.append('  It also said: ' + r.stderr.strip()[:300])
    return '\n'.join(say)


with open('night.log', encoding='utf-8') as f:
    given = f.read()
rnd = random.Random(8)
nights = [
    ('The log next to your file, night.log', given),
    ('Few errors, and many sizes, pages and paths with a 5 and a 0 in them', night(rnd, 60, {}, noise=True) + ''.join(line(rnd, '/letters', s) for s in [500, 502, 503, 504, 599]) + line(rnd, '/parcels', 503)),
    ('Counts of 9, 10 and 100, and two that are equal', night(rnd, 50, {'/bells': 9, '/letters': 10, '/parcels': 100, '/ink': 9})),
    ('One path, always with another page after the ?', ''.join(line(rnd, f'/letters?page={i}', 500) for i in range(12)) + line(rnd, '/ink', 500) * 2),
    ('A night without one error', night(rnd, 40, {})),
]
with ThreadPoolExecutor() as pool:  # all at the same time, because starting a program is slow on Windows
    wrong = [w for w in pool.map(look, *zip(*nights)) if w]
if wrong:
    print(wrong[0])
sys.exit(1 if wrong else 0)
