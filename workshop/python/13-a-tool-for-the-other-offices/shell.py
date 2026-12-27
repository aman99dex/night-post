"""Part of the check: starts the installed command many times in one process, because starting Python is slow.
Writes what happened to results.json."""
import io
import json
import os
import sys
import tomllib
import traceback
from importlib.metadata import entry_points


def call(work, stdin=''):
    """Run work() like a program: (exit code, stdout, stderr)."""
    kept = sys.stdin, sys.stdout, sys.stderr
    out, err = io.BytesIO(), io.BytesIO()
    sys.stdin = io.TextIOWrapper(io.BytesIO(stdin.encode()), encoding='utf-8')
    sys.stdout = io.TextIOWrapper(out, encoding='utf-8', newline='\n', write_through=True)
    sys.stderr = io.TextIOWrapper(err, encoding='utf-8', newline='\n', write_through=True)
    try:
        code = work()
    except SystemExit as stop:
        code = stop.code
    except BaseException:
        traceback.print_exc()
        code = 1
    if code is not None and not isinstance(code, int):  # sys.exit('text') does the same
        print(code, file=sys.stderr)
        code = 1
    streams = sys.stdout, sys.stderr
    sys.stdin, sys.stdout, sys.stderr = kept
    for stream in streams:
        stream.detach()  # or closing it would close the text we still need
    return {'code': code or 0, 'out': out.getvalue().decode(), 'err': err.getvalue().decode()}


def load_module():
    import weighbook  # noqa: F401


def direct():
    import weighbook
    print(weighbook.main(['night.txt']) == 0 or 'main did not return 0')


def install(site):
    """Write what pip writes, from PYPROJECT."""
    import weighbook
    scripts = tomllib.loads(weighbook.PYPROJECT).get('project', {}).get('scripts', {})
    info = os.path.join(site, 'weighbook-1.0.0.dist-info')
    os.mkdir(info)
    with open(os.path.join(info, 'METADATA'), 'w', encoding='utf-8') as f:
        f.write('Metadata-Version: 2.4\nName: weighbook\nVersion: 1.0.0\n')
    with open(os.path.join(info, 'entry_points.txt'), 'w', encoding='utf-8') as f:
        f.write('[console_scripts]\n' + ''.join(f'{k} = {v}\n' for k, v in scripts.items()))


def installed():
    """The script that pip makes does just this."""
    sys.argv[0] = 'weighbook'
    (command,) = entry_points(group='console_scripts', name='weighbook')
    sys.exit(command.load()())


def main(site, calls):
    sys.argv = ['weighbook']
    results = {'import': call(load_module)}
    if not results['import']['code']:
        import weighbook
        results['pyproject'] = getattr(weighbook, 'PYPROJECT', None)
        results['direct'] = call(direct)
        results['install'] = call(lambda: install(site))
        for args, stdin in calls:
            sys.argv = ['weighbook', *args]
            results[' '.join(args)] = call(installed, stdin)
    with open('results.json', 'w', encoding='utf-8') as f:
        json.dump(results, f)


if __name__ == '__main__':
    main(sys.argv[1], json.loads(sys.argv[2]))
