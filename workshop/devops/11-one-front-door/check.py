import re
import sys
import textwrap

from nginxmodel import Nginx, NginxError


def wrap(text, width=110):
    """Break long lines, and keep the indentation of each."""
    out = []
    for line in text.split('\n'):
        indent = re.match(r'\s*(- )?', line)[0]
        out += textwrap.wrap(line, width, subsequent_indent=' ' * len(indent), break_long_words=False, break_on_hyphens=False) or ['']
    return '\n'.join(out)


SITE, API, NAME = '127.0.0.1:3000', '127.0.0.1:9001', 'letters.night-post.example'
WHO = {SITE: 'the site', API: 'the api'}
wrong = []


def ask(nginx, what, path, to, arrives, **more):
    """Send one request and compare what arrives. Returns the answer, or None when it is lost already."""
    got = nginx.ask(path, **more)
    if got['status'] != 200:
        extra = {413: ' The program behind it never saw the request.'}.get(got['status'], '')
        wrong.append(f'{what}\n    The answer is {got["status"]}: {got["why"]}.{extra}' if got['status'] else f'{what}\n    No answer: {got["why"]}.')
        return None
    if got['to'] != to:
        wrong.append(f'{what}\n    It went to {WHO.get(got["to"], got["to"])}, and it should go to {WHO[to]}. The location in line {got["line"]} took it.')
        return None
    if got['path'] != arrives:
        wrong.append(f'{what}\n    {WHO[to].capitalize()} was asked for {got["path"]}, and it should be asked for {arrives}.')
        return None
    return got


def headers(what, got, forged=False):
    if got is None:
        return
    h, tip = got['headers'], ''
    if got['own'] and got['outer']:
        tip = f'\n    Line {got["line"]}: this location has a proxy_set_header of its own, so the ones of the server do not count here.'
    if h.get('host') != NAME:
        wrong.append(f'{what}\n    Host: {h.get("host")}. The program behind it thinks that is its name, and writes it into links. It should be {NAME}.{tip}')
    elif h.get('x-forwarded-proto') != 'https':
        wrong.append(f'{what}\n    X-Forwarded-Proto: {h.get("x-forwarded-proto", "is not there")}. The caller came with https.{tip}')
    elif h.get('x-forwarded-for') != '203.0.113.9':
        value = h.get('x-forwarded-for')
        if value == '10.0.0.1':
            wrong.append(f'{what}\n    X-Forwarded-For: 10.0.0.1. The caller wrote that header himself, and it was handed on.{tip}')
        elif value and forged:
            wrong.append(f'{what}\n    X-Forwarded-For: {value}. The caller sent a forged "10.0.0.1", and now it stands in the first place, which the api believes. His real address is 203.0.113.9.')
        else:
            wrong.append(f'{what}\n    X-Forwarded-For: {value or "is not there"}. So all callers look the same. The address of this caller is 203.0.113.9.{tip}')


def look(nginx):
    forged = {'X-Forwarded-For': '10.0.0.1'}
    a = ask(nginx, 'GET /', '/', SITE, '/')
    ask(nginx, 'GET /apiary/bees', '/apiary/bees', SITE, '/apiary/bees')
    b = ask(nginx, 'GET /api/letters/7?full=1', '/api/letters/7?full=1', API, '/letters/7?full=1')
    if wrong:
        return
    headers('GET /', a)
    headers('GET /api/letters/7?full=1', b)
    if not wrong:
        headers('GET /api/letters/7 from a caller who lies about his address', nginx.ask('/api/letters/7', headers=forged), forged=True)
    ask(nginx, 'POST /api/parcels with a photo of 20 MB', '/api/parcels', API, '/parcels', body=20 * 2**20)
    what = 'GET /live, a WebSocket'
    live = ask(nginx, what, '/live', API, '/live', headers={'Upgrade': 'websocket', 'Connection': 'Upgrade', **forged})
    if live:
        h = live['headers']
        if h.get('upgrade', '').lower() != 'websocket' or 'upgrade' not in h.get('connection', '').lower():
            wrong.append(f'{what}\n    The api got a plain GET, with Connection: {h.get("connection", "nothing")} and Upgrade: {h.get("upgrade", "nothing")}. nginx does not hand on the wish to change the protocol, unless you write these two headers.')
        elif live['version'] != '1.1':
            wrong.append(f'{what}\n    Upgrade exists only since HTTP/1.1, and many versions of nginx speak 1.0 to the programs behind. Set proxy_http_version.')
        elif live['wait'] < 600:
            wrong.append(f'{what}\n    It works for {live["wait"]:.0f} seconds. Then nobody has said a word, and nginx closes the line. It can be silent for 10 minutes.')
        headers(what, live, forged=True)


try:
    with open('task.conf', encoding='utf-8') as f:
        look(Nginx(f.read()))
except NginxError as e:
    wrong = [f'nginx would not start with this file. {e}']
except (IndexError, ValueError, KeyError, TypeError) as e:
    wrong = [f'The check cannot follow this file: {e}. Is there a line without its value?']
print(wrap('\n'.join(wrong[:3])))
if len(wrong) > 3:
    print(f'And {len(wrong) - 3} more, but these first.')
if not wrong:
    print('One door, and everybody arrives where they wanted to go. The bees are fine too.')
sys.exit(1 if wrong else 0)
