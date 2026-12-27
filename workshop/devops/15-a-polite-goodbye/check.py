import json
import subprocess
import sys

def play(*how):
    """Start one evening. Both run at the same time."""
    return subprocess.Popen([sys.executable, '-X', 'utf8', 'evening.py', *how], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, encoding='utf-8', errors='replace')


def result(p, name):
    """The exit code, the errors, and what was written down."""
    try:
        said = p.communicate(timeout=16)[1].strip()
    except subprocess.TimeoutExpired:
        p.kill()
        said = p.communicate()[1].strip()
    diary = {}
    try:
        with open(name, encoding='utf-8') as f:
            for line in f:
                entry = json.loads(line)
                diary[entry['what']] = entry
    except (OSError, ValueError):
        pass
    return p.returncode, said, diary


busy, empty = play(), play('quiet')  # the second one without customers
code, said, diary = result(busy, 'diary.jsonl')
alone = result(empty, 'quiet.jsonl')[2].get('end', {}).get('after', 0)


def status(name):
    return diary.get(name, {}).get('status')


wrong = []
end = diary.get('end')
if 'signal' not in diary:
    if 'never ready' in diary:
        wrong.append(f'Before any signal: GET /ready answered {status("never ready")} for 8 seconds. It should be 200 while the window is open.')
    elif 'error' in diary:
        wrong.append(f'main() stopped with an error: {diary["error"]["text"]}')
    elif 'left early' in diary:
        wrong.append('main() returned before anybody asked it to stop.')
    else:
        wrong.append('The program did not start. ' + (said.split('\n')[-1] if said else ''))
elif end is None and 'too long' in diary:
    wrong.append('After SIGTERM the program did not end within 6 seconds. Sooner or later it is killed the hard way.')
    wrong.append('Does your signal function call server.shutdown()? That waits for serve_forever, and serve_forever stands still while your function runs.' if status('ready') in (None, 'lost (TimeoutError)') or 'lost' in str(status('ready')) else 'Who is still waiting for whom?')
elif end is None:
    wrong.append(f'SIGTERM came, and the program was dead at once (exit code {code}). Somebody at the window heard the first half of a letter.')
else:
    if status('early letter') != 200:
        wrong.append(f'A request had begun before the signal, and it got no answer ({status("early letter") or "cut off in the middle"}). The program ended after {end["after"]:.1f} seconds, with the request still running. Who waits for it?')
    if status('ready') != 503:
        wrong.append('Half a second after the signal: ' + (f'GET /ready answered {status("ready")}, and it should be 503. The load balancer thinks everything is fine and sends more people.' if isinstance(status('ready'), int) else f'GET /ready got no answer ({status("ready") or "cut off"}). The window is closed already, but the news needs 1.5 seconds to arrive. Keep listening for so long.'))
    if status('late letter') != 200 and not wrong:
        wrong.append(f'Half a second after the signal a new request came, because the load balancer did not know yet. It got no answer ({status("late letter") or "cut off in the middle"}). \nRequests inside the 1.5 seconds count like all others.' + (' It was cut off when the program ended: threads that are daemons die with the program.' if status('late letter') is None else ''))
    if not wrong:
        if 'error' in diary:
            wrong.append(f'main() ended with an error: {diary["error"]["text"]}')
        elif alone > 3.5:
            wrong.append(f'Everybody got an answer. But on an evening without one customer, the program still needed {alone:.1f} seconds to end, and the news needs only 1.5. Do not guess how long a letter takes: wait for the requests that have begun.')
        elif end['code'] != 0:
            wrong.append(f'Everybody got an answer, but the exit code is {end["code"]}. That looks like a crash. It should be 0.')
print('\n'.join(w for w in wrong if w))
if not wrong:
    print(f'The signal came. Both letters were read to the end, and the window closed after {end["after"]:.1f} seconds. No complaints.')
sys.exit(1 if wrong else 0)
