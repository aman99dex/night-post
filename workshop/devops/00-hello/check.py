import os
import shutil
import subprocess
import sys
import tempfile

with open('task.sh', encoding='utf-8') as f:  # reading as text also turns Windows line ends into \n
    script = f.read()


def night(build, publish):
    """Run the script with two pretend steps. Returns the exit code, which steps ran, and the output."""
    with tempfile.TemporaryDirectory() as d:
        for name, text in [('task.sh', script), ('build', f'#!/bin/sh\necho build >> steps\nexit {build}\n'), ('publish', f'#!/bin/sh\necho publish >> steps\nexit {publish}\n')]:
            with open(os.path.join(d, name), 'w', encoding='utf-8', newline='\n') as f:
                f.write(text)
            os.chmod(os.path.join(d, name), 0o755)
        # shutil.which finds Git Bash here. A plain 'bash' could be another one on Windows.
        r = subprocess.run([shutil.which('bash'), 'task.sh'], cwd=d, capture_output=True, text=True, encoding='utf-8', stdin=subprocess.DEVNULL, timeout=15)
        steps = ''
        if os.path.exists(os.path.join(d, 'steps')):
            with open(os.path.join(d, 'steps'), encoding='utf-8') as f:
                steps = f.read()
        return r.returncode, steps.split(), r.stdout + r.stderr


wrong = []
code, steps, out = night(build=0, publish=0)
if code != 0 or steps != ['build', 'publish'] or 'published' not in out:
    wrong.append(f'A good night: every step works. The script ran {steps} and ended with exit code {code}. It printed: {out.strip()!r}')
code, steps, out = night(build=3, publish=0)
if 'publish' in steps:
    wrong.append('The build failed, and the script published the broken timetable anyway.')
if code == 0:
    wrong.append('The build failed, and the script still ended with exit code 0.')
code, steps, out = night(build=0, publish=5)
if code == 0 or 'published' in out:
    wrong.append(f'Publishing failed. The script ended with exit code {code} and printed: {out.strip()!r}')
print('\n'.join(wrong))
sys.exit(1 if wrong else 0)
