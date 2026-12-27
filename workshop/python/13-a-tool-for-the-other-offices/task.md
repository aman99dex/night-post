# A tool for the other offices

Your little weighing script is good. Now four other offices want it. They write: "It does nothing when we import it, except crash. When the file is missing it prints a page of Python. And how do we install it?"

Open `task.py`. It will be installed as the module `weighbook`. Make a real command line tool of it.

**The command:** `weighbook FILE [--over GRAMS] [--json]`

- `FILE` has lines `town,grams`. `-` means: read from standard input. Empty lines are skipped.
- It adds up the grams per town and prints one line per town in the order of the alphabet: the town, a tab, the grams. `--over 500` shows only towns with more than 500 g in total.
- `--json` prints one JSON object instead, for example `{"Brae": 80, "Hollin": 180}`.

**The rules of the shell:**

- `main(argv=None)` does the work and returns the exit code. Importing the module does nothing.
- 0: it worked, also when there is nothing to show. 1: the file cannot be read, or a line is broken. Then one line on **stderr** says what is wrong (with the line number, for a broken line), nothing goes to stdout, and no traceback is shown. 2: wrong use. `argparse` does this for you.
- `python -m weighbook night.txt` works too.

**The package:** `PYPROJECT` in `task.py` is the text of `pyproject.toml`. Add the entry in `[project.scripts]` that makes the command `weighbook` call your `main`. Say also that Python 3.12 or newer is needed.

The check plays the installer: nothing is downloaded. It reads your `PYPROJECT`, puts the module in a folder, and starts the command the way an installed script does.

## Why it matters at work
Other programs start your tool: cron, a pipeline, a colleague's shell script. They look only at the exit code, and they read stdout. When an error ends with code 0, the pipeline goes on with nothing. With an entry point, `pip install .` or `uv tool install .` puts your command on the path.
