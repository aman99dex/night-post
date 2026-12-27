# Night Post (working title): game design doc

Written 27 December 2026 from five research reports in [docs/research](docs/research/). Those hold the sources. This doc holds the decisions.

Labels: **Measured** = we ran it. **Sourced** = read on a page linked in the research. **Guess** = our judgement, not tested yet.

## 0. Where it stands (27 December 2026, third pass)

**Fifteen acts are built and playable: 125 nights.** Beside them stands a workshop of 125 small jobs with real tools: HFT in C++, embedded C, Rust, C++, Python, the machine, SQL and DevOps (`npm run workshop`). This section wins wherever an older section disagrees.

It is now built for one player, Aman. So testers, market, rivals and release plans below are history, kept only for reference.

| Was planned | Now | Why |
|---|---|---|
| Canvas 2D, dots and boxes first | A 3D night valley in three.js | The look is half of the fun |
| 6 levels | 7 nights: the six, plus a boss that combines heap, cache and crash recovery | A hard ending |
| No story | A mystery told in letters after each win | He asked for all four hooks |
| Lezer parser | Hand-written parser | Clear error messages |
| Levels in JSON | Levels in TypeScript (`src/sim/nights.ts`) | Each night needs its own rules |

**Run it:** `npm run dev`, then open http://localhost:4477. **Check it:** `npm test` (compares the language with real Python, proves every night can be won on many seeds, and proves the known shortcuts lose).

**Do not open `solutions/` before you have won the night.**

How a night works: read the letter, write code, survive three growing waves, then the same code is checked on four hidden nights. Hints open one at a time, only after a new failed attempt. A won window starts to flicker after 3 days, then 7, 20 and 60, and asks you to rebuild it from an empty page. `lib.py` keeps your own functions for later nights.

**Every night of all fifteen acts was won in a real browser with real clicks**, and every starting program was seen to lose with a clear message.

**Not covered yet:** REST, GraphQL and gRPC design, HTTP caching, TLS, OAuth. DNS, networks and IAM in a real cloud, disaster recovery. Raft log replication, fencing tokens, isolation levels, inverted indexes. Quickselect, interval and bitmask DP, strongly connected components. Logistic regression, boosting, CNN, A/B test statistics, recommenders. Tokenisation, sampling, LoRA, RLHF, HNSW, MCP. No Go, Java or TypeScript track. Speaking aloud under time pressure.

**Not known yet:** whether it is fun and whether the difficulty is right. Only bots and Claude have played it.

## 1. The game in one minute

You inherit a dead courier office in a dark valley. You bring it back by writing Python-like code. Letters arrive, your code sorts, stores and sends them, and windows light up across the map.

One rule drives everything:

> **The world keeps growing until yesterday's correct code is too slow, too big or too fragile.**

A letter is already a request. It has an address, a size, a deadline and a cost if it is lost. So the same world can grow from "look up an address" to "run a failing distributed system" without changing the subject.

**What makes it different:** the code you write *is* the backend, and it has to survive growing live load.

## 2. Decisions

| Question | Decision | Why |
|---|---|---|
| Build it? | Yes, as a learning and portfolio project | As a business it is unproven. See section 9 |
| World | Courier network that grows from one desk to a region | Load is visible as glowing letters, and it fits every topic |
| First player | You | You feel the exact gap it fills |
| First audience after you | Working juniors, 0 to 3 years, who like automation games | They can already code, so no beginner course is needed |
| Language | Python subset. Same answer as real Python, or a clear "not supported" error | Almost-Python teaches wrong habits |
| Platform | Free static web page. No server, no accounts | One link, no running cost |
| Stack | TypeScript, Vite, CodeMirror 6, three.js, our own small interpreter | See section 7 |
| First release | 7 nights, not 50 | Tests the one new idea before the big content bill |
| Name | Keep the folder as `coding-game` until you choose | See section 10 |

## 3. What we learned from The Farmer Was Replaced

**Why it works** (sourced)

- Code costs game time: a drone action is 200 ticks, reading a sensor is 1. So you *feel* a slow algorithm.
- It is one continuous world, not a list of puzzles.
- Watching your own loop run is satisfying.

**Where it loses people** (sourced)

| Milestone | Players who reached it |
|---|---|
| Ran first code | 90% |
| Planted carrots | 62% |
| Planted a pumpkin | 36% |
| Made a maze | 13% |
| Used several drones | 9% |
| Unlocked everything | 1.5% |

The best computer science puzzles sit where about one player in seven goes. Players also complain about sudden difficulty jumps, idle waiting, a clumsy editor and lost code.

**So we will:**

1. Put the first real algorithm inside the first 10 minutes.
2. Offer fast-forward from day one. Waiting is never content.
3. Charge game time only for things worth thinking about. That developer had to make variables and function calls free, because pricing them rewarded ugly code.
4. Never lock basic Python behind unlocks.
5. Always keep two or three jobs open, so one hard wall never ends the game.

## 4. The core loop

```mermaid
flowchart LR
  A["Letters arrive"] --> B["Your code handles them"]
  B --> C["Earn stamps"]
  C --> D["Connect a new village"]
  D --> E["Load grows"]
  E --> F["Your old code jams, visibly"]
  F --> G["Replay it, see why, rewrite"]
  G --> B
```

**Each new idea follows the same five steps:**

1. **Wall.** Load rises and working code jams.
2. **Attempt.** You try something. Failing is free.
3. **Name.** Only now a short card says "this is called a heap, and here is where it is used at work".
4. **Reuse.** A nearby job needs it in a different shape.
5. **Return.** Days later an unlabelled job needs it again.

**Scores.** Three that fight each other: speed, cost, reliability. No solution wins all three. You compare against your own past runs, not a global top 100.

**Every failure is a replay.** Click the lost letter and see which line lost it.

**Hints cost effort.** First the symptom, then a question, then the idea in another setting, then a worked answer. If you read the answer, the job comes back later in a changed form.

### The first 10 minutes (guess)

| Minute | What happens |
|---|---|
| 0-1 | One letter on a dark desk. Run the given line. A window lights up |
| 1-3 | Ten letters. Write a loop |
| 3-5 | Two villages. Add an `if` |
| 5-7 | A second desk. 100 letters flow alone. First "it works" moment |
| 7-9 | 40 villages. Checking the list one by one makes a visible jam |
| 9-10 | Try a lookup table. The jam clears. The game names it: hash map |

## 5. The full map

Six acts. This is the direction, **not** the first release.

| Act | World | What breaks | What you learn |
|---|---|---|---|
| 1. The desk | One office | Slow code | Hash map, two pointers, sliding window, stack, binary search, heap |
| 2. The valley | Roads and villages | Bad routes | Trees, BFS, topological sort, Dijkstra, DP, backtracking |
| 3. The ledger | Records and customers | Lost or doubled letters | LRU cache, SQL indexes, transactions, job queues, idempotency, retries, rate limits |
| 4. The region | Many offices | Jams and dead offices | Load shedding, sharding, consistent hashing, replication, leader election |
| 5. The storms | Releases, outages, bills | Bad deploys, lag | Memory limits, bin packing, health checks, canary and rollback, autoscaling, alerts, infrastructure as code, least privilege |
| 6. The translators | Foreign mail needs an AI model | Slow, costly GPUs | KV cache memory, continuous batching, prefix cache, quantisation, speculative decoding, model routing |

The two curriculum reports hold 55 level ideas. Four pairs overlap (retry storm, overload, observability, dependency graphs), which leaves about 51. Full tables: [04](docs/research/04-dsa-backend-system-design.md) and [05](docs/research/05-cloud-devops-inference.md).

### One idea keeps growing

You import your own earlier code. If your heap was slow in act 1, it hurts you again in act 6.

| Starts as | Becomes | Then |
|---|---|---|
| Hash map | LRU cache, then a sharded cache | Consistent hashing, then the prefix cache |
| Heap | Job scheduler, then a job queue | Retries and idempotency, then the GPU request scheduler |
| Binary search | Database index | Composite index, then the shard key |
| Sliding window | Rate limiter | Error-budget alerts |
| Topological sort | CI pipeline | Terraform-style plan and apply |

### The rule that keeps it a game

Every idea must pass all three, or it stays out:

1. Your code decides it.
2. You can see it on the map.
3. It can fail in an interesting way.

**These fail the rule,** so teach them outside the game: Big-O definitions, REST naming, SQL syntax drills, YAML, cloud product names, subnets, secrets storage, attention maths, RAG quality, full Raft.

## 6. Proof that the mechanics work

The research agents ran these as code. All three were run again afterwards and the results matched.

**Heap level.** Same letters, same deadlines. "Late" means missed its deadline.

| Letters | Scan for the most urgent | Heap |
|---|---|---|
| 16 | 148 ops, 0 late | 182 ops, 0 late |
| 1,000 | 915,025 ops, **990 late** | 32,753 ops, **0 late** |
| 10,000 | 99,181,252 ops, **9,991 late** | 480,076 ops, **0 late** |

At 16 letters the simple scan wins. That is true in real life too, and the game should say so.

**AI inference level.** One simulated GPU, 2.5 requests per second, average of 20 seeds.

| Policy | On time | On-time answers per second |
|---|---|---|
| Wait for the whole batch to finish | 0.4% | 0.00 |
| Refill the batch every step, reserving the maximum memory | 12.3% | 0.14 |
| Refill every step, read whole prompts | 66.9% | 1.06 |
| Refill every step, read prompts in chunks | 91.8% | 1.55 |

**Interpreter.** A small test version gives the same output and cost whether it runs in slices of 1 or 1,000,000 units, and it stops an infinite loop.

**Two results that change the design:**

- **Luck matters.** The best inference policy scored from 49% to 100% on single seeds. Always score across many seeds.
- **The naive answer sometimes wins.** In our simple retry model, "retry immediately" finished fastest because the server never crashed. Overload has to reduce capacity. Simulate every level before drawing it.

## 7. How it is built

```mermaid
flowchart LR
  subgraph Page["Browser page"]
    ED["Code editor"]
    CV["Canvas map"]
    UI["Run, pause, step, speed"]
  end
  subgraph W["Web Worker"]
    VM["Python-subset interpreter"]
    CORE["Event simulation + seeded random"]
    GRID["Desk and roads"]
    SVC["Offices, queues, caches, GPUs"]
  end
  LV["Level files, JSON"] --> CORE
  ED --> VM
  UI --> VM
  VM <--> CORE
  CORE --> GRID
  CORE --> SVC
  CORE -->|"snapshots"| CV
  T["Tests in Node"] --> CORE
```

**Why our own interpreter?** "Every operation costs time" is the game, and no ready-made option gives that cleanly.

- Real Python in the browser (Pyodide) is about 6.3 MB, and it reports the same number of steps for sorting 10 items and 100,000 items.
- Skulpt has no `heapq`.
- The MicroPython build we tested gets dictionary order wrong.

**One simulation for everything.** It is a queue of future events, and time jumps to the next one. Your program is one more process in it. The desk world and the service world plug into the same core.

**Two counters, not one.** The reports disagreed here. The architecture test charged every step, while the design needs variables and function calls to be free. So:

- *Game cost* counts only meaningful operations and drives the score.
- *Step limit* counts everything and only stops infinite loops.

**Rules that keep results fair**

- Same code and same seed always give the same result. Whole-number time, our own random generator, no wall clock.
- The inference simulator uses decimals today, so it needs converting before it goes in.
- Every level ships with a good solution that passes and a weak one that must fail.
- Every language test also runs in real Python, and the output must match.

**Real tools come later, as optional labs:** real SQLite first, then a local checker for Docker and Kubernetes (kind), OpenTofu and llama.cpp. They are pass or fail and never affect scores. Avoid LocalStack, whose free plan is non-commercial only.

## 8. Does it make you better? How we check

Honest position: we found **no study** showing that games like this improve interview or job skill. Structured learning games help modestly, and free sandboxes much less. So we measure it.

A topic turns gold only after all five:

| Check | When |
|---|---|
| Solve a changed version with hidden data | Same day |
| Rebuild from a blank editor, with the level name hidden | Day 3 and day 10 |
| Do it in real Python, SQL or a real tool | Same week |
| Solve one linked LeetCode problem you have not seen | Same week |
| Explain the trade-off aloud for two minutes | Day 10 |

**It does not replace LeetCode.** Your DSA sprint comes first each day. The game is strongest where LeetCode shows nothing: queues, caching, retries, overload, failure and cost.

**A trap to know about: you cannot learn from a puzzle whose answer you wrote.** So:

- Claude writes the levels, the hidden data and the reference solutions.
- You play each level blind before opening `solutions/`.
- You build and must be able to explain the interpreter and the simulation. That is where building teaches the most.

## 9. Competition, honestly

| Rival | Has | Does not have |
|---|---|---|
| Server Survival (free, open source, over 6,000 stars) | 25 levels of cloud architecture as tower defence, in the browser. Includes caching, queues, autoscaling, region failover, and an AI chapter with GPU batching, cold starts and deadlines | You place boxes. You write no code, so you never write the scheduler, cache or retry rule |
| System Design Inc. (Steam, unreleased, demo out) | 38 contracts, live traffic, crashes | Canvas wiring; its page mentions no coding |
| The Farmer Was Replaced | Python-like code, polish, over 1M sold (one trade report) | Backend, systems, AI |
| Boot.dev | Backend, DSA and Docker, with XP | It is a course, not a world |
| Code: Terraform, FORK BOMB (Steam, 2026) | Python-like automation | Backend topics |

- "Nobody teaches system design in a game" is **false**. Do not say it.
- We did not find a game where your own code is the backend under growing load. A missed one is possible, and nobody on our side played these rivals.
- **Money:** the median 2025 Steam indie game made about $347 (estimate). Our most likely result on Steam is 0 to 1,000 copies (guess). Farmer is an outlier and had a publisher.

**Legal, in brief (not legal advice).** Game ideas and rules are free to use. Code, art, text and close look-alikes are not. So no farm, no drone, no crops, no copied function names or unlock tree, and no "The X Was Replaced" title.

## 10. Names

No Steam store result for any of these on 27 December 2026. None has had a trademark search.

| Name | For | Against |
|---|---|---|
| **Night Post** | Fits the world, warm, memorable | Says nothing about code. No .com check done |
| **Prodfall** | Developers get the joke. .com looked free | Fits a server theme more than a courier one |
| Packet Orchard | Friendly. .com looked free | Sounds like a farm game, which we want to avoid |

## 11. Build plan (original, replaced by section 0)

### Step 0. Play the rivals
Play Server Survival and the System Design Inc. demo for about two hours each. Write down what ours does better. **If you cannot name it, stop here.**

### Step 1. Two ugly prototypes: dots and boxes, no art
Extend the interpreter test with `for`, `dict` and a cost table, then build:

- **A. Hook.** One desk, 10 to 10,000 letters. *Pass: 3 of 5 testers rewrite working code without being told.*
- **B. Late game.** Two offices and a queue. One office dies and you write the retry rule. *Pass: testers can explain why a letter was delivered twice.*

**B matters more.** The biggest risk is that later topics turn into settings screens, which would be two games glued together. We find out before building act 1 properly.

### Step 2. First playable: 6 levels, 60 to 90 minutes

| # | Level | Concept | How the naive way fails |
|---|---|---|---|
| 1 | First light | Loops and conditions | Letters pile up by hand |
| 2 | Forty villages | Hash map | Checking every village jams the desk |
| 3 | Rush post | Heap | The backlog grows faster than it clears |
| 4 | The far store | LRU cache | Every customer waits, or the counter fills up |
| 5 | The dead office | Backoff and jitter | Retries flatten it again as it recovers |
| 6 | Paid twice | Idempotency | Customers get charged twice |

SQL indexes were on the research shortlist, but they need real SQLite, so they lead step 4.

**Interpreter gate:** run 30 typical interview solutions against real Python. If fewer than 25 match, switch to Skulpt with a cost table.

### Step 3. Ten testers
Juniors who are not close friends. **Stop or shrink if** fewer than 5 finish the first 20 minutes, or fewer than 3 come back unasked within a week.

### Step 4. Grow, one act at a time
1. SQL index level, then AI inference (KV cache and continuous batching). It fits this game best. Server Survival already has GPU batching as boxes you place, so ours must be about *writing* the scheduler.
2. Trees, BFS and topological sort, because interviews need them.
3. Then the rest of the map, in the order you want to learn it.

### Not in the first version
Accounts, leaderboards, multiplayer, Steam, mobile, 3D, level editor, real Kubernetes, story, all six acts.

### Stop at any time if
Your interview practice drops for two weeks, or a rival ships code-under-load with good reviews.

## 12. Biggest risks

| Risk | What we do |
|---|---|
| Later acts become configuration forms | Prototype B first, plus the three-part rule in section 5 |
| Interpreter never ends | Fixed subset, add features only when a level needs them, 30-solution gate |
| Fun to build, never finished | 6 levels, then real testers, then decide |
| Teaches something false | Compare with real Python and known formulas; say where the model is simplified |
| Feels like learning but is not | The five checks in section 8 |

## 13. What nobody has verified

- That it is fun. Aman has not played it yet.
- That it improves interview or job skill.
- Interpreter speed and identical results in real browsers. Tested in Node only.
- Every level except the ones in section 6 is a design on paper.
- Tick prices, star limits, tester pass marks and the 60 to 90 minute length are guesses.

## 14. Files

| File | What is in it |
|---|---|
| [01-game-design.md](docs/research/01-game-design.md) | How the original works, why players leave, learning evidence, 3 concepts compared |
| [02-architecture.md](docs/research/02-architecture.md) | Tool comparison, interfaces, folder layout, tests |
| [03-competitors-use-case.md](docs/research/03-competitors-use-case.md) | Rivals, audience, sales, legal, names, kill criteria |
| [04-dsa-backend-system-design.md](docs/research/04-dsa-backend-system-design.md) | 30 levels, full heap level spec |
| [05-cloud-devops-inference.md](docs/research/05-cloud-devops-inference.md) | 25 levels, simulation formulas, full batching level spec |
| [sims/](docs/research/sims/) | Test code behind section 6. `vm/vm.mjs` needs `npm i @lezer/python` |
