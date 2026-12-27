"""Makes logs for the check. `night.log` was made with this file too."""
import random

NIGHTS = {'/parcels': 31, '/letters': 9, '/ink': 7, '/stamps': 4, '/bells': 1}
PATHS = ['/stamps', '/letters', '/parcels', '/ink', '/bells', '/letters/50', '/stamps/500']


def line(rnd, path, status, size=None):
    clock = f'{rnd.randint(0, 5):02}:{rnd.randint(0, 59):02}:{rnd.randint(0, 59):02}'
    size = size or rnd.randint(120, 9000)
    query = f'?page={rnd.randint(1, 90)}' if '?' not in path and rnd.random() < 0.4 else ''
    return f'10.0.{rnd.randint(0, 9)}.{rnd.randint(2, 250)} - - [14/Nov/2026:{clock} +0000] "{rnd.choice(["GET", "GET", "POST"])} {path}{query} HTTP/1.1" {status} {size} "-" "{rnd.choice(["courier/2.1", "Mozilla/5.0 (X11; Linux x86_64)", "curl/8.17.0"])}" {rnd.randint(1, 900) / 1000:.3f}\n'


def night(rnd, good, bad, noise=False):
    rows = [line(rnd, rnd.choice(PATHS), rnd.choice([200, 200, 200, 201, 304, 404, 429]), rnd.choice([500, 502, 1503, 5000]) if noise or rnd.random() < 0.2 else None) for _ in range(good)]
    rows += [line(rnd, path, rnd.choice([500, 502, 503, 504])) for path, n in bad.items() for _ in range(n)]
    rnd.shuffle(rows)
    return ''.join(rows)


if __name__ == '__main__':
    with open('night.log', 'w', encoding='utf-8', newline='\n') as f:
        f.write(night(random.Random(50), 260, NIGHTS))
