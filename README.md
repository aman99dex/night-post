# Night Post

A game you play by writing Python. You take over a post office that has been dark for eleven years. Your code sorts and sends the letters, and the windows of a 3D valley light up as they arrive.

Each night has three waves, and each wave is bigger. Code that works for 8 letters can fall apart at 900.

| Act | Nights | What you learn |
|---|---|---|
| The desk | 7 | event loops, hash maps, heaps, caches, retries, doing things once |
| The sorting floor | 6 | two pointers, windows, prefix sums, stacks, binary search |
| The roads | 8 | recursion, BFS, topological order, Dijkstra, DP, backtracking, union-find |
| The ledger | 8 | indexes, batching, lost updates, queues, rate limits, cache stampedes |
| The region | 8 | load shedding, load balancing, sharding, quorums, consensus, tracing |
| The long winter | 9 | limits, scheduling, health checks, builds, canaries, autoscaling, alerts |
| Under the floor | 8 | KV cache, batching, quantization, speculative decoding, routing |
| The toolmaker's shop | 8 | low-level design and machine coding: strategy, undo, publish and subscribe, state machines, a lift, seat booking |
| The planning room | 8 | high-level design: short links, news feed, autocomplete, nearby search, notifications, file sync, presence |
| The long climb | 13 | harder DSA: tries, two heaps, intervals, edit distance, knapsack, bits, Fenwick trees, string search, spanning trees |
| The stone library | 9 | inside a database: write-ahead log, B-trees, log-structured storage, MVCC, streams, two-phase commit |
| The wire | 10 | networks, operating systems and security: lost messages, scheduling, paging, deadlock, injection, passwords, tokens |
| The clockmaker | 5 | Python in depth: generators, shared references, decorators, special methods, an event loop |
| The weather house | 9 | machine learning: gradient descent, honest testing, trees, backpropagation, embeddings, attention, drift |
| The couriers | 9 | AI agents: tool loops, small context, retrieval, prompt injection, asking a person, evaluation, planning |
| The lamp works | 7 | electronics: Ohm's law, sensors, capacitors, relays, analogue to digital, feedback, batteries |
| The silent machine | 8 | a computer from NAND gates: adders, registers, state machines, an instruction set, a pipeline |
| The engine room | 8 | embedded: timers, interrupts, debouncing, ring buffers, I2C, priority inversion, sleep, safe updates |
| The walking yard | 8 | robotics: PID control, dead reckoning, sensor fusion, arms, path following, path planning, particle filters, fleets |
| The listening post | 6 | signals: sampling, Fourier transforms, filters, error correction, compression, a receiver |
| The weather balloons | 8 | cloud: edge caches, autoscaling, cost, queues, permissions, subnets, fan-out, failover |
| The front counter | 8 | web backends: HTTP caching, paging, API versions, GraphQL batching, OAuth, TLS, webhooks |
| The seven bells | 8 | distributed systems: replicated logs, fencing tokens, vector clocks, isolation, CRDTs, gossip, search, quorums |
| The deep stair | 8 | the hardest DSA: quickselect, interval and bitmask DP, components, negative edges, flow, common ancestors |
| The mirror room | 8 | more machine learning: honest scores, boosting, PCA, convolution, optimisers, A/B tests, recommenders |
| The word mill | 8 | inside language models: tokens, sampling, positions, LoRA, preferences, HNSW, structured output, training on many machines |
| The translators | 8 | compilers: lexers, parsers, type inference, bytecode, garbage collection, hot paths, regular expressions |
| The picture house | 6 | games and graphics: the frame, collisions, cameras, depth, online play |
| The exchange | 8 | trading systems: order matching, market data, queues, order types, slicing, risk checks, pairs, market making |
| The dice house | 8 | quant maths: expected value, bet sizing, testing an edge, ruin, options, Monte Carlo, risk, false discoveries |
| The short wire | 8 | low latency: memory layout, false sharing, branches, lock-free queues, allocation, honest timing, clocks |

Every act is open from the start, so you can go where you like. The atlas shows what each act teaches and what you have done. Every night you win can be watched again, next to the code you started with.

## Play it

Open https://aman99dex.github.io/night-post/ in Chrome or Edge and choose Install in the address bar. After the first visit it works with no internet.

Your progress is saved in that browser only. Use **Back up** and **Restore** to move it.

## Run it from the code

Needs Node 22.18 or newer.

```
npm install
npm run dev
```

Then open http://localhost:4477.

## Test it

```
npm test
```

This compares the game's Python with stored results of real Python, proves every night can be won on many seeds, and proves the known shortcuts lose.

## Spoilers

`solutions/` holds the answer to every night. Play first.

The design is in [DESIGN.md](DESIGN.md).

## The workshop

Small jobs with real tools, in your own editor: HFT in C++, embedded C, Go, TypeScript, Rust, C++, Python, the machine under your programs, SQL and DevOps. A little program checks your file every time you save it.

```
npm install
npm run workshop
```

What you need to install for each track is in [workshop/README.md](workshop/README.md).
