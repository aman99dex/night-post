# 02. Architecture: how to build it

Checked on 27 December 2026. Labels used here:

- **[n]** = read on the web page listed in Sources.
- **Measured** = I ran it on this laptop (Node 22.23) in a scratch folder.
- **Inferred** = my judgement. Not proven.

## 1. The answer first

Build a **static web page in TypeScript + Vite** with four parts:

1. A small **Python-subset interpreter that we write** (source, then bytecode, then a VM). It runs in a Web Worker.
2. One **discrete-event simulation core**. The grid world and the service world are two plug-ins on it.
3. **CodeMirror 6** for the editor.
4. **Plain Canvas 2D** for drawing, reading snapshots only.

No server, no accounts and no desktop app in version one. Runtime dependencies: CodeMirror and Lezer, both MIT.

The interpreter is the only big thing we build. "Every operation costs game time" is the game, and no ready-made Python I found gives that cleanly.

## 2. Running the player's code

### Comparison

Sizes are gzip -9 of the published files (measured). Versions, dates and licences are from the npm registry [1] and GitHub [2].

| Option | Version, date, licence | Size | Cost per operation? | Pause and step? | Closeness to real Python |
|---|---|---|---|---|---|
| **Own subset VM** | ours | parser 33 KB + our code | **Yes, exact** | **Yes, trivial** | Only what we build; must be tested against CPython |
| Pyodide | 314.0.8, Nov 2026, MPL-2.0 | about 6.3 MB | Partly, through trace events | By blocking the worker (inferred) | **Best**: it is CPython 3.14.2 |
| Skulpt | npm 1.2.0, Mar 2021, MIT; repo still gets commits | 232 KB | Per statement, not per operation | Yes, debug mode | Medium: gaps below |
| Brython | 3.15.1, Dec 2026, BSD-3 | 243 KB + 1.1 MB stdlib | No hook found | No hook found | Not tested |
| MicroPython WASM | 1.29.0-6, Aug 2026, MIT | 229 KB | No: `settrace` needs a custom build [3] | No | Medium: gaps below |
| JS-Interpreter | 6.0.2, Jun 2026, Apache-2.0 | not measured | Yes, `step()` [4] | Yes | None: ES5 JavaScript, about 200 times slower than native [4] |
| QuickJS WASM | 0.32.0, Feb 2026, MIT | about 500 KB, not gzipped [5] | No: only a coarse interrupt handler [5] | Weak | None: JavaScript |
| Lua (wasmoon) | 1.16.0, Dec 2023, MIT | 111 KB wasm | Yes in Lua itself: a hook every N instructions [36] | C-level hooks can yield [36]; not tested in wasmoon | None: not Python |

### What my tests showed

**Pyodide**
- A 200,000-turn loop took 21 ms untraced, 251 ms with line events and 1,491 ms with opcode events (3.4 million events).
- Sorting 10 items and sorting 100,000 items both gave **7 opcode events**. Built-ins hide their real cost, so we would still need our own cost table.
- `hash("abc")` and set order changed between two runs. Setting `PYTHONHASHSEED=0` through `loadPyodide({env})` fixed both in my test.
- Interrupts need a worker plus `SharedArrayBuffer`, so special server headers [6].

**Skulpt 1.2.0**
- `heapq`, `functools` and `dataclasses` are missing. `:=` and `match` are syntax errors.
- `Counter`, generators with `send`, big integers and f-strings worked.
- Its debug callback fired once per statement.

**MicroPython (PyScript build)**
- No `Counter`, `bisect`, `lru_cache`, `dataclasses`, `match` or `sys.settrace`.
- Dict order was **not** insertion order: `{'b','a','c'}` printed as a, c, b. That would teach something false.

**Own VM (77-line spike)**
- It covers functions, recursion, `while`, `if`, lists, generators and a charged `sorted`.
- Running 1, 7 or 1,000,000 cost units at a time gave the same output and the same total cost (21,771).
- `while True: pass` stopped at its budget and knew its line number.
- Speed: about 33 to 60 million bytecode steps per second. A full version will be slower (inferred).

### Decision: own VM

- **Pause** means "stop calling `run()`". No threads or shared memory.
- **Infinite loops** are harmless. The budget ends the slice.
- **Shared code is safe by design**: the player's code is data. It reaches only functions we register. Never turn it into JavaScript with `eval`. Use JS `Map`, not plain objects, for player names, and cap memory, recursion and output.
- **Generators** are just a saved frame.

The original game made the same choice: a simple language similar to Python, but not exactly Python [7].

### Language scope

| Version one | Later | Never |
|---|---|---|
| `int` (exact, big), `float`, `str`, `bool`, `None`, list, tuple, dict, set, slices | Classes, exceptions, generators, dataclasses | `eval`, `exec`, files, sockets |
| `if`, `while`, `for`, functions, closures, lambda, comprehensions, f-strings | `heapq`, `bisect`, `Counter`, `defaultdict`, `lru_cache` | C extensions, NumPy |
| `sorted` with `key`, `range`, `enumerate`, `zip`, `min`, `max`, `deque` | `match`, type hints (parse and ignore) | Full `asyncio` |

Add "later" items when a level needs them. Classes and `heapq` come first, because interviews use them.

Three fidelity rules:

1. **Same answer as CPython, or a clear "not supported" error.** Never a silent difference.
2. Write `heapq` and `bisect` in the player's own language, so their cost is counted naturally and the player can read them.
3. Run every test program through real Python too, and compare output. Python 3.14.7 is already installed here.

Known traps: JS numbers lose exactness above 2^53, negative `//` and `%`, `1 == 1.0 == True` as dict keys, tuple keys, and stable sorting. Real set order is not stable, so document ours.

## 3. Drawing and editor

| Renderer | Version, licence | Size (gzip) | Verdict |
|---|---|---|---|
| **Canvas 2D** | built in | 0 | **Start here.** Enough for a small grid and some boxes and moving dots (inferred) |
| three.js | r188, Dec 2026, MIT | 198 KB | First upgrade if the look needs 3D; already known |
| PixiJS | 8.24.0, Dec 2026, MIT | 167 KB, small sample | Upgrade if thousands of sprites get slow |
| Phaser | 4.3.0, Dec 2026, MIT | 408 KB | Brings its own game loop and systems we do not need |
| Godot web | 4.8, Dec 2026, MIT | large | No C# on web; WebGL 2 only [8]. Splits the code into a second language |

| Editor | Version, licence | Size (gzip) | Verdict |
|---|---|---|---|
| **CodeMirror 6** | 6.0.2, MIT | 156 KB with Python | **Use.** Modular; supports phones and screen readers [9] |
| Monaco | 0.58.0, Nov 2026, MIT | about 1.2 MB, all chunks | VS Code feel, but about 8 times heavier |

CodeMirror's Python grammar is Lezer. My spike used that same parser, so colouring and running share one grammar. Catch: Lezer recovers from errors, so we must reject error nodes and write friendly messages ourselves.

## 4. One simulation core

### Model

Use **discrete-event simulation**: a heap of future events, and time jumps to the next one. SimPy orders its heap by (time, increasing id), so events at equal times run first-in, first-out, and it is deterministic [10]. Copy that idea.

No separate tick model is needed: a tick is just an event that schedules itself.

**The key idea: a player program is one more process in the simulation.**

```text
loop:
  next = time of earliest world event
  vm.run(next - now)      // player spends time up to that event
  now  = now + cost spent
  apply world action or world event, in (time, id) order
```

- **Grid world (DSA):** `move()` costs 200, a bytecode step costs about 1. A bad algorithm loses because time runs out.
- **Service world:** requests, timeouts, crashes and GPU batches are events. Player code is a control loop (`scale()`, `queue_depth()`) or a handler (`def route(req)`).
- **Several workers:** each has its own VM and local time. The lowest (time, id) runs next.

### Determinism rules

1. Time is a whole number. Never use the wall clock inside `sim`.
2. Use one small seeded generator in our code, with a separate stream for traffic, failures and map. Never `Math.random`.
3. Avoid `Math.sin`, `log`, `exp` and `pow` in `sim`. MDN warns that many `Math` functions differ between browsers, and even between systems on the same engine [11]. For random arrival gaps, ship a fixed integer lookup table.
4. The renderer never writes to the simulation.
5. A replay stores `{simVersion, levelId, seed, code, inputs}`, not frames. Keep a rolling state hash to find the first difference.

Fast-forward is the same loop without drawing.

### Levels as data

One JSON file per level, checked by a TypeScript type and a small validator:

```json
{
  "id": "svc-03-cache", "world": "service", "simVersion": 1,
  "seeds": [11, 12, 13], "timeLimit": 600000,
  "unlocks": ["dict", "deque", "cache.get", "cache.put"],
  "costs": { "cache.get": 5, "db.query": 400 },
  "setup": {
    "nodes": [{ "id": "db", "kind": "database", "slots": 4 }],
    "traffic": [{ "at": 0, "rps": 50 }, { "at": 300000, "rps": 400 }],
    "faults": [{ "at": 400000, "kind": "crash", "node": "db" }]
  },
  "goals": [{ "metric": "p99", "max": 250 }, { "metric": "errorRate", "max": 0.01 }],
  "stars": { "cost": [900, 600, 400] }
}
```

- Level files contain **no code**. New behaviour is a new `kind` in TypeScript.
- Score on several seeds, so a hard-coded answer fails.

## 5. Real tools later

Core levels are simulated. "Real mode" is an optional lab after the simulated level.

| Tool | Status and licence | Real or simulated | Verdict for a solo dev |
|---|---|---|---|
| SQLite WASM | 3.55.0, Dec 2026, Apache-2.0 on npm; 415 KB | Real SQL | **First real tool to add** |
| PGlite | 0.6.4, Dec 2026, Apache-2.0; about 5.3 MB | Real Postgres in WASM [12] | Good for `EXPLAIN` and index lessons |
| Docker + local checker | Desktop is free for personal use, education, non-commercial open source and small businesses [13] | Real | Good as a small command-line checker |
| kind / k3d | v0.33.0 Apache-2.0 / v5.9.0 MIT | Real cluster; kind needs a container runtime [14] | Optional; test laptop memory |
| kwok | v0.8.0, Jun 2026, Apache-2.0 | Real API, **fake pods**: a curl gets no answer [15] | Best for scheduling and scaling labs |
| Terraform | 1.17.3, BSL | Real | Player installs it. The licence bars competing paid products [16] |
| OpenTofu | 1.13.13, Dec 2026, MPL-2.0 | Real | **Prefer this** |
| LocalStack | Repo archived Mar 2026 [17]; free Hobby plan is **non-commercial only** [18] | Fake AWS | Avoid as a dependency |
| Moto server | 5.2.7, Dec 2026, Apache-2.0 | Fake AWS; works with Terraform [19] | Use instead of LocalStack |
| v86 | Dec 2026, BSD-2 | Real 32-bit x86, no 64-bit [20] | Possible Linux shell lab; needs a disk image |
| WebContainers | API 1.6.4 | Real Node.js | Avoid: for-profit production use needs a paid licence [21] |
| container2wasm | v0.8.5, Nov 2026, Apache-2.0 | Real, emulated | Experimental, with GPL parts in images [22]. Skip |
| WebLLM | 0.2.89, Nov 2026, Apache-2.0 | Real small model; needs WebGPU [23] | Fun lab. Smallest models I checked are 273 to 290 MB |
| transformers.js | 4.3.2, Oct 2026, Apache-2.0 | Real small model | Better first pick for embeddings (inferred) |

Rules:

- **Never score a level on real timing or real model output.** Keep real labs pass/fail and off leaderboards.
- Simulate GPUs, batching and token queues. The lesson is the queueing.
- WebGPU is off by default in Firefox, with partial support in desktop Safari [24], so it can only be a bonus.
- Model weights have their own licences. Check each one.
- A web page cannot run Docker. The honest shape is a small local checker that prints a result code.

## 6. Packaging, saves, leaderboards

| Topic | Recommendation |
|---|---|
| First release | Web page. No install, easy to share |
| Hosting | Cloudflare Pages: static requests are free and unlimited [25]; 25 MiB per file, 20,000 files [26] |
| Saves | IndexedDB, plus export and import as one JSON file. Browser storage can be cleared, so the export matters |
| VS Code editing | Open a folder with the File System Access API and re-read changed files. Chrome and Edge only, not Firefox or Safari [27]. Poll file times: `FileSystemObserver` is still non-standard [28] |
| Desktop | Only for Steam. Tauri apps can be under 600 KB because they use the system webview [29]; Electron's Windows zip is 159 MB (measured) |
| Steam | $100 per app, returned after $1,000 adjusted gross revenue [30]. User reports say the Steam overlay works with Electron but not Tauri [31], so test before choosing |

The original game stores `.py` files and has a "File Watcher" setting [7], so players will expect this.

### Leaderboard, when wanted

The client sends **code + seed + claimed score**. The server re-runs it with the same `sim` package and keeps only its own result.

- Workers' free plan gives 100,000 requests a day but only **10 ms CPU per request** [32]. That is about 300,000 to 600,000 steps at spike speed, too tight for long levels (inferred).
- Cheapest fix: a Worker saves the entry to D1 as "pending" (free: 100,000 rows written a day, 5 GB [33]). A scheduled GitHub Action verifies in batches. Standard runners are free for public repositories [34].
- Replay stops fake scores. It does **not** stop copied solutions. Use hidden seeds, hide top code, and accept the rest.

## 7. Recommended stack

| Piece | Choice | Why this dependency is allowed |
|---|---|---|
| Language | TypeScript 7.1 | Same code in the browser and in the verifier |
| Build | Vite 8.4 (MIT) | Already known |
| Editor | CodeMirror 6 + `lang-python` | A good code editor is not worth writing |
| Parser | `@lezer/python` 1.1 | Already inside the editor |
| Tests | `node --test` | Built in; Node 22.18+ runs `.ts` directly [35]. Measured: works here |
| Interpreter, simulation, random numbers, drawing | Our code | The heart of the game, or tiny |

No React, game engine, backend or state library.

```mermaid
flowchart LR
  subgraph Page["Main thread"]
    ED["CodeMirror editor"]
    UI["Controls, goals, metrics"]
    CV["Canvas renderer"]
    SV["Saves: IndexedDB / folder"]
  end
  subgraph W["Web Worker"]
    RUN["Runner"]
    VM["Python-subset VM"]
    CORE["Event queue + seeded random"]
    GW["Grid world"]
    SW["Service world"]
  end
  LV["Level JSON"] --> RUN
  ED --> RUN
  UI -->|"run, pause, step, speed"| RUN
  RUN --> VM
  RUN --> CORE
  CORE --> GW
  CORE --> SW
  RUN -->|"snapshot, line, events"| CV
  RUN --> UI
  ED --- SV
  CLI["Node: tests, bots, score verifier"] --> RUN
```

### Main interfaces

```ts
interface VM {
  run(budget: number): "budget" | "action" | "done" | "error";
  readonly cost: number;
  readonly line: number;
}
interface World {
  readonly api: Record<string, HostFn>;      // what the player may call
  handle(ev: SimEvent, sim: Sim): void;      // the only place state changes
  snapshot(): unknown;                       // read-only, for drawing
  metrics(): Record<string, number>;         // for goals
}
type HostFn = (args: Value[], sim: Sim) => { cost: number; result: Value };
type Replay = { simVersion: number; levelId: string; seed: number; code: string };
function simulate(level: Level, r: Replay): { score: number; passed: boolean; hash: string };
```

`simulate()` is a pure function. The game, the tests and the verifier all call it.

### Folders

```text
coding-game/
  docs/
  levels/            grid/*.json, service/*.json
  solutions/         one good and one weak .py per level
  src/
    lang/            compile.ts, vm.ts, builtins.ts, prelude.py
    sim/             core.ts, rng.ts, simulate.ts, grid.ts, service.ts
    worker.ts
    ui/              main.ts, editor.ts, draw-grid.ts, draw-service.ts, save.ts
  test/              lang/*.py, *.test.ts
  index.html
```

One package, no monorepo. Rule: `lang` and `sim` never import from `ui` or touch the DOM.

### Tests

1. **CPython match:** run each `test/lang/*.py` in our VM and in real Python; output must be equal.
2. **Determinism:** same replay with slices of 1, 7 and 1,000,000; the hash must match. Also compare Node with Chrome and Firefox.
3. **Bot per level:** the good solution passes on every seed. The weak one (for example O(n²)) **fails**. This proves the level teaches its point.
4. **Service maths:** compare a simple queue with the known M/M/1 formula, so the simulator does not teach wrong numbers.
5. **Safety:** infinite loop, deep recursion, huge list and huge string each end with a clean error.

## 8. Top risks and cheapest test

| Risk | Cheapest spike | Stop or change if |
|---|---|---|
| Interpreter grows without end | 2 to 3 days: run 30 typical interview solutions, compare with CPython | Under 25 match: use Skulpt with a cost table, or Pyodide with line costs |
| Costs feel unfair or random | One level, three solutions (O(n²), O(n log n), O(n)); show a cost profile per line | Ranking does not match Big-O |
| Service world is dull or wrong | One level: traffic, queue, 2 workers, cache; plain boxes | Not fun after an evening of play |
| Results differ between browsers | Hash 100 replays in Node, Chrome and Firefox | Any mismatch: remove floats from `sim` |
| Error messages confuse learners | Feed 20 common mistakes to the parser | Lezer messages stay vague: hand-write the parser |
| Canvas looks too plain | One polished screen, half a day | Move drawing to three.js; `sim` does not change |

Do the interpreter and service-world spikes first.

## 9. Do NOT build in version one

- Accounts, backend, leaderboard, multiplayer, desktop app
- Real Docker, Kubernetes, Terraform or LLM modes
- Other player languages (Go, JavaScript)
- Level editor, mod support, level scripting language
- Full Python, PyPI imports, autocomplete server
- A 3D engine, or an abstraction for swapping renderers
- Time-travel debugging (replay from the start instead)

## 10. Not verified

- How the original game checks its leaderboard scores.
- Skulpt's unreleased `master`: only npm 1.2.0 was tested.
- Brython stepping. I found no mention in its FAQ [37].
- WebLLM output being repeatable, and its speed on this laptop.
- Steam overlay with Tauri or Electron: user reports only.
- kind and k3d memory use, and Canvas speed in a busy service world.
- VM speed and determinism in browsers: measured in Node only.
- Time estimates and pass marks are my guesses.

## Sources

1. npm registry, for each package: https://registry.npmjs.org/pyodide (same pattern for the others); files measured from https://cdn.jsdelivr.net/npm/
2. GitHub API, for each repository: https://api.github.com/repos/skulpt/skulpt (same pattern for the others)
3. https://docs.micropython.org/en/latest/library/sys.html
4. https://neil.fraser.name/software/JS-Interpreter/docs.html
5. https://github.com/justjake/quickjs-emscripten
6. https://pyodide.org/en/stable/usage/keyboard-interrupts.html
7. https://store.steampowered.com/app/2060160/The_Farmer_Was_Replaced/
8. https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html
9. https://codemirror.net/
10. https://simpy.readthedocs.io/en/latest/topical_guides/time_and_scheduling.html
11. https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Math
12. https://pglite.dev/docs/about
13. https://docs.docker.com/subscription/desktop-license/
14. https://kind.sigs.k8s.io/docs/user/quick-start/
15. https://kwok.sigs.k8s.io/
16. https://www.hashicorp.com/en/bsl and https://github.com/hashicorp/terraform/blob/main/LICENSE
17. https://github.com/localstack/localstack
18. https://www.localstack.cloud/pricing
19. https://docs.getmoto.org/en/latest/docs/server_mode.html
20. https://github.com/copy/v86
21. https://webcontainers.io/enterprise
22. https://github.com/container2wasm/container2wasm
23. https://webllm.mlc.ai/docs/user/get_started.html ; model sizes from https://huggingface.co/mlc-ai/SmolLM2-135M-Instruct-q0f16-MLC and https://huggingface.co/mlc-ai/Qwen2.5-0.5B-Instruct-q4f16_1-MLC
24. https://caniuse.com/webgpu
25. https://developers.cloudflare.com/pages/functions/pricing/
26. https://developers.cloudflare.com/pages/platform/limits/
27. https://caniuse.com/native-filesystem-api
28. https://developer.mozilla.org/en-US/docs/Web/API/FileSystemObserver
29. https://v2.tauri.app/start/
30. https://partner.steamgames.com/doc/gettingstarted/appfee
31. https://github.com/MicrosoftEdge/WebView2Feedback/discussions/4019 (seen as a search summary, not opened)
32. https://developers.cloudflare.com/workers/platform/limits/
33. https://developers.cloudflare.com/d1/platform/pricing/
34. https://docs.github.com/en/billing/concepts/product-billing/github-actions
35. https://nodejs.org/docs/latest-v22.x/api/typescript.html
36. https://www.lua.org/manual/5.4/manual.html
37. https://brython.info/static_doc/3.13/en/faq.html
