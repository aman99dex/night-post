# Night Post

**Learn computer science by running a post office.** It has been dark for eleven years, and tonight you take over. You write Python that sorts and sends the letters, and the windows of a 3D valley light up as they arrive.

**[Play it in your browser](https://aman99dex.github.io/night-post/)**. It's free, and there's nothing to sign up for.

![Python code on the left; on the right a lit post office in a dark 3D valley, with panels that show how the night is going](docs/images/graphics.webp)

31 acts, 248 nights and 155 workshop jobs, from hash maps to language models, robots and trading systems.

## How a night works

1. **You get a job and a few functions.** The first night starts with this:

   ```python
   # One letter, one road.
   letter = take()
   print(letter)
   send(letter, letter.road)
   ```

2. **You run your code and watch it work.** The board shows what your code is doing, so you can see where it goes wrong.
3. **Three waves come, each bigger than the last.** Code that works for 8 letters can fall apart at 900.
4. **You win and the valley gets brighter.** A card explains the idea behind the night and where it is used in real systems. You can watch any night you won again, next to the code you started with.

If you're stuck, hints open one at a time, a new one each time a try fails. Every act is open from the start, and the atlas shows what each one teaches and what you have done.

| Trading: follow an exchange, packet by packet | Embedded: keep a yard of machines running |
|---|---|
| ![Letters fly over the valley while the code follows an exchange](docs/images/trading.webp) | ![Rows of machines under lamps, controlled by a few lines of Python](docs/images/embedded.webp) |

## What you learn

### Start here, and Python

| Act | Nights | What you learn |
|---|---|---|
| The desk | 7 | event loops, hash maps, heaps, caches, retries, doing things once |
| The clockmaker | 5 | Python in depth: generators, shared references, decorators, special methods, an event loop |

### Data structures and algorithms

| Act | Nights | What you learn |
|---|---|---|
| The sorting floor | 6 | two pointers, windows, prefix sums, stacks, binary search |
| The roads | 8 | recursion, BFS, topological order, Dijkstra, DP, backtracking, union-find |
| The long climb | 13 | harder DSA: tries, two heaps, intervals, edit distance, knapsack, bits, Fenwick trees, string search, spanning trees |
| The deep stair | 8 | the hardest DSA: quickselect, interval and bitmask DP, components, negative edges, flow, common ancestors |

### Backend, databases and system design

| Act | Nights | What you learn |
|---|---|---|
| The ledger | 8 | indexes, batching, lost updates, queues, rate limits, cache stampedes |
| The stone library | 9 | inside a database: write-ahead log, B-trees, log-structured storage, MVCC, streams, two-phase commit |
| The front counter | 8 | web backends: HTTP caching, paging, API versions, GraphQL batching, OAuth, TLS, webhooks |
| The toolmaker's shop | 8 | low-level design and machine coding: strategy, undo, publish and subscribe, state machines, a lift, seat booking |
| The planning room | 8 | high-level design: short links, news feed, autocomplete, nearby search, notifications, file sync, presence |
| The region | 8 | load shedding, load balancing, sharding, quorums, consensus, tracing |
| The seven bells | 8 | distributed systems: replicated logs, fencing tokens, vector clocks, isolation, CRDTs, gossip, search, quorums |

### Cloud, DevOps, networks and security

| Act | Nights | What you learn |
|---|---|---|
| The long winter | 9 | limits, scheduling, health checks, builds, canaries, autoscaling, alerts |
| The weather balloons | 8 | cloud: edge caches, autoscaling, cost, queues, permissions, subnets, fan-out, failover |
| The wire | 10 | networks, operating systems and security: lost messages, scheduling, paging, deadlock, injection, passwords, tokens |

### Machine learning and AI

| Act | Nights | What you learn |
|---|---|---|
| The weather house | 9 | machine learning: gradient descent, honest testing, trees, backpropagation, embeddings, attention, drift |
| The mirror room | 8 | more machine learning: honest scores, boosting, PCA, convolution, optimisers, A/B tests, recommenders |
| Under the floor | 8 | KV cache, batching, quantization, speculative decoding, routing |
| The word mill | 8 | inside language models: tokens, sampling, positions, LoRA, preferences, HNSW, structured output, training on many machines |
| The couriers | 9 | AI agents: tool loops, small context, retrieval, prompt injection, asking a person, evaluation, planning |

### Trading and quant

| Act | Nights | What you learn |
|---|---|---|
| The exchange | 8 | trading systems: order matching, market data, queues, order types, slicing, risk checks, pairs, market making |
| The dice house | 8 | quant maths: expected value, bet sizing, testing an edge, ruin, options, Monte Carlo, risk, false discoveries |
| The short wire | 8 | low latency: memory layout, false sharing, branches, lock-free queues, allocation, honest timing, clocks |

### Hardware, robots and signals

| Act | Nights | What you learn |
|---|---|---|
| The lamp works | 7 | electronics: Ohm's law, sensors, capacitors, relays, analogue to digital, feedback, batteries |
| The silent machine | 8 | a computer from NAND gates: adders, registers, state machines, an instruction set, a pipeline |
| The engine room | 8 | embedded: timers, interrupts, debouncing, ring buffers, I2C, priority inversion, sleep, safe updates |
| The walking yard | 8 | robotics: PID control, dead reckoning, sensor fusion, arms, path following, path planning, particle filters, fleets |
| The listening post | 6 | signals: sampling, Fourier transforms, filters, error correction, compression, a receiver |

### Compilers and graphics

| Act | Nights | What you learn |
|---|---|---|
| The translators | 8 | compilers: lexers, parsers, type inference, bytecode, garbage collection, hot paths, regular expressions |
| The picture house | 6 | games and graphics: the frame, collisions, cameras, depth, online play |

## Get everything on your computer

The website has all 248 nights. The 155 workshop jobs need real compilers, so they work when the game runs from a folder on your computer. Then everything is in one window.

1. Install [Node](https://nodejs.org) 22.18 or newer.
2. [Download Night Post](https://github.com/aman99dex/night-post/archive/refs/heads/main.zip) and unpack it.
3. On Windows, open **Night Post.cmd**. On a Mac or Linux, open a terminal in the folder and run `npm install`, then `npm start`.

The game opens in your browser. Click **Workshop** at the bottom right for the jobs.

If you only want the nights, open [the website](https://aman99dex.github.io/night-post/) in Chrome or Edge and choose Install in the address bar. After the first visit it works with no internet.

Your nights are saved in the browser, separately for the website and for your own copy. **Back up** and **Restore** in Settings move them.

## The workshop

155 small jobs with real tools: HFT in C++, embedded C, Go, TypeScript, Rust, C++, Python, the machine under your programs, SQL and DevOps. You read the task, write the code and press Check, and your own compiler tests it. If a track needs a tool you don't have, the page says how to install it.

If you like your own editor better, `npm run workshop` does the same in a terminal. Both use the same files and the same progress. [workshop/README.md](workshop/README.md) has the details.

## How it's built

The game runs in your browser and needs no server. Only the workshop uses a small helper on your own computer, `workshop/api.ts`, which answers nobody but the game's own page.

- **Its own Python.** `src/lang` is a parser, compiler and virtual machine for Python, written in TypeScript. Time in the game is counted in steps of your program, so faster code really does better.
- **The nights.** `src/sim` holds the simulated worlds, one or more files per act in `src/sim/acts`.
- **The valley and the boards.** `src/ui` draws them, with three.js for the 3D and CodeMirror for the editor.

The full design is in [DESIGN.md](DESIGN.md), and [docs/BUILD.md](docs/BUILD.md) explains how to write a night.

## Work on the code

```bash
npm install
npm run dev
```

Then open http://localhost:4477.

`npm test` compares the game's Python with stored results of real Python, proves every night can be won on many seeds, and proves the known shortcuts lose.

## Spoilers

`solutions/` holds the answer to every night. Play first.

## Credits

Some ideas come from open projects. They are listed with their licences in [CREDITS.md](CREDITS.md).
