import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

with open('task.sh', encoding='utf-8') as f:
    script = f.read()


def morning(what, letters, inbox='inbox', archive='archive', old=()):
    """Run the script once. Returns one line about the first thing that went wrong, or ''."""
    with tempfile.TemporaryDirectory() as d:
        with open(os.path.join(d, 'task.sh'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(script)
        os.mkdir(os.path.join(d, inbox))
        if old:
            os.mkdir(os.path.join(d, archive))
        for folder, names in [(inbox, letters), (archive, old)]:
            for name in names:
                with open(os.path.join(d, folder, name), 'w', encoding='utf-8') as f:
                    f.write('letter ' + name)
        try:
            r = subprocess.run([shutil.which('bash'), 'task.sh', inbox, archive], cwd=d, capture_output=True, text=True, encoding='utf-8', errors='replace', stdin=subprocess.DEVNULL, timeout=15)
        except subprocess.TimeoutExpired:
            return f'{what}: the script did not come to an end.'
        said = (r.stdout + r.stderr).strip()

        def there(folder):
            p = os.path.join(d, folder)
            return set(os.listdir(p)) if os.path.isdir(p) else set()
        left, arrived = there(inbox), there(archive)
        story = f'\n  Files: {", ".join(repr(n) for n in letters) or "none"}\n  The script said: {said or "nothing"}'
        if left:
            return f'{what}: still in the inbox: {", ".join(repr(n) for n in sorted(left))}.{story}'
        lost = set(letters) | set(old)
        lost -= arrived
        if lost:
            return f'{what}: not in the archive: {", ".join(repr(n) for n in sorted(lost))}. Found there: {sorted(arrived)}.{story}'
        for name in letters:
            with open(os.path.join(d, archive, name), encoding='utf-8') as f:
                if f.read() != 'letter ' + name:
                    return f'{what}: {name!r} in the archive has the words of another letter.{story}'
        if r.returncode:
            return f'{what}: the exit code is {r.returncode}, and it should be 0.{story}'
        last = r.stdout.strip().split('\n')[-1].strip()
        if last != f'moved {len(letters)} letters':
            return f'{what}: the last line should be "moved {len(letters)} letters".{story}'
    return ''


days = [
    ('Names with a space, two spaces and a quote', dict(letters=['17.txt', 'two lamps.txt', 'a  gap.txt', "Joss's map.txt"])),
    ('Names that look like a pattern or an option', dict(letters=['[ab].txt', 'a.txt', 'z.txt', '-n'])),
    ('Folders with a space, and letters of yesterday in the archive', dict(letters=['18.txt', '19.txt'], inbox='from Hollin', archive='old  letters', old=['1.txt', '2.txt', '3.txt'])),
    ('An empty inbox', dict(letters=[])),
]
with ThreadPoolExecutor() as pool:  # all days at the same time, because starting a program is slow on Windows
    wrong = [w for w in pool.map(lambda day: morning(day[0], **day[1]), days) if w]
if wrong:
    print(wrong[0])
    if len(wrong) > 1:
        print('\nNot right yet either: ' + '; '.join(w.split(':')[0].lower() for w in wrong[1:]) + '.')
sys.exit(1 if wrong else 0)
