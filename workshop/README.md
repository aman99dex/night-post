# The workshop

Small jobs with real tools: HFT in C++, embedded C, Go, TypeScript, Rust, C++, Python, the machine under the programs, SQL and DevOps. You work in the game's window (open `Night Post.cmd`, or run `npm start`, and click Workshop) or in your own editor. There a little program watches your file and checks it on every save. Nothing is downloaded, and no account is needed.

## Play in a terminal

| Command | What it does |
|---|---|
| `npm run workshop` | goes on with the first unfinished exercise of your last track, or shows all tracks |
| `npm run workshop rust` | starts or continues a track: `hft`, `embedded`, `go`, `ts`, `rust`, `cpp`, `python`, `machine`, `sql`, `devops` |
| `npm run workshop rust 03` | opens one exercise again |
| `npm run workshop rust once` | one check, no watching. Exit code 0 means it passes. `npm run workshop rust -- --once` is the same |

While it watches: `h` next hint, `l` list, `r` start this one again (your old code is kept as `old-1.rs` and so on), `q` quit. If your terminal does not react to single keys, press the letter and then Enter.

Your files and your progress are in `workshop/mine/`. Git ignores that folder. Only your task file counts there: the check always comes from the original folder, so changing the copy of the check changes nothing.

You need `rustc` for Rust, `g++` for C++ and HFT, `gcc` and Python 3 for embedded C (gcc comes with g++), Go 1.27 or newer and Python 3 for Go, Python 3 for TypeScript (its compiler comes with `npm install`), Python 3 for the other tracks, and bash (it comes with Git on Windows) for DevOps. A track without its tool is skipped.

## Write an exercise

```
workshop/<track>/NN-name/              solutions/workshop/<track>/NN-name/
  task.md      story, job, why           task.<ext>     the answer
  task.<ext>   the file to edit          wrong-a.<ext>  a tempting wrong answer
  check.<ext>  the test                  wrong-b.<ext>  another one, if you like
  hints.md     3 hints, `---` between
```

`00-hello` in each track is a complete small example. Copy its shape.

- `NN` is two digits, used once per track. The numbers are the order.
- There is exactly one `task.<ext>` besides `task.md`. The answer has the same name, and wrong answers have the same extension. Other files the check needs may lie in the exercise folder, under any other name.
- `check.rs` for rust, `check.cpp` for cpp and hft, `check.py` for all other tracks.
- `task.md` starts with `# Title` and has the line `## Why it matters at work`. No em dashes and no exclamation marks in the prose (code in backticks is free).
- The shipped task and every wrong answer must be refused **by the check itself**, with a plain line about what is wrong. A Python traceback, a silent failure or a stop by the time limit does not count.
- The solution compiles without warnings.

How a check runs: the exercise folder is copied to a new temporary folder, the answer is put in as `task.<ext>`, and the check runs with that folder as its working directory. The folder is deleted afterwards, so files made there are fine. There is no keyboard input.

- **rust:** `rustc --edition 2024 --test check.rs`, then the tests run one after another. The player sees the message of each failed assert, so write messages.
- **cpp:** `g++ -std=c++23 -O2 -Wall -Wextra check.cpp`. Print with `std::endl` or to `std::cerr`, otherwise the text is lost when the program crashes. Ubuntu has an older g++, so do not use `<print>` or other parts of the library newer than g++ 13. For a compiler that stops at a missing piece, the message of the compiler is what the player reads.
- **check.py:** standard library only. `import task` works. Catch errors of the player's code and explain them. Give every `subprocess` call a `timeout`, and give a list, not `shell=True`.
- **bash in a check.py:** `subprocess.run([shutil.which('bash'), ...])`. Plain `'bash'` starts WSL on many Windows machines. Read scripts as text and write them with `newline='\n'`, because Git may have given the file Windows line ends.
- **git in a check.py:** it sees no global or system settings, so give a name and mail with `git -c user.name=... -c user.email=...`, and the first branch with `git init -b main`. Work in the current folder or in a `tempfile` folder.
- Limits: 20 seconds for the check (stay far below, the build server is slow), 90 seconds for the compiler. Output after about 40 lines is cut in the middle.

Test one track, or one exercise:

```
node --test --test-reporter=spec --test-name-pattern="rust/" test/workshop.test.ts
node --test --test-reporter=spec --test-name-pattern="rust/03" test/workshop.test.ts
```
