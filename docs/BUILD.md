# How to build a night

Read this whole file, then `src/sim/run.ts`, `src/sim/kit.ts` and `src/sim/acts/desk.ts` (the finished first act, your quality bar) and `solutions/`. Play-test numbers matter more than ideas: **simulate first, write prose last.**

## What the game is
The player (one person, a working junior backend engineer who wants to have fun and get much better) writes real Python. Their code is the only thing that moves time forward. Touching data costs ticks, thinking is free. The same program meets three growing waves (Dusk, Midnight, The rush). Naive code wins Dusk, wobbles at Midnight, and visibly collapses in The rush. The player works out why, rewrites, and only after winning learns the real name of the idea.

## Hard rules for every night
1. **Discovery, not instruction.** Title, brief, starting code, calls and early hints never name the algorithm or pattern. The card, shown after winning, does.
2. **The naive way works on wave 1 and fails on wave 3 because of its cost or its fault, not a trick.** The starting code runs, is short, is a sensible first idea, and loses. Where possible it wins wave 1.
3. **At least two weak solutions** in `solutions/weak/<id>.<letter>.py`: tempting, plausible shortcuts that must lose wave 3 on every seed or nearly every seed, by a clear margin. The good solution wins all waves on all seeds with slack (a decent but not perfect version of the right idea must also pass: test one yourself).
4. **The player's code decides it, it shows on the board or in the valley, and it fails in an interesting way.** No filling in settings: the player writes logic that reads a changing situation.
5. **True to real life.** The mechanic must teach something that stays true outside the game. If the model is simplified, say so in `card.work` or `card.twist`. Never teach something false.
6. **Fair.** Everything needed is in the brief, the calls or observable by print(). Hidden numbers that matter must be discoverable. Error messages from your API are friendly, say what was wrong and how to fix it, and use `raise('ValueError', ...)`. Bad arguments (None, strings, negative numbers, floats, huge numbers, objects from elsewhere) never crash the engine: use `int()`, `num()`, `held()` from the kit.
7. **Deterministic.** Use only `r.rnd`. Never Math.random or Date.
8. **Fast.** Good solution, wave 3, under 700 ms in `test/bench.ts`. Losing programs must also end: always set `r.dawn`.
9. Every night has `view(r)`: 1 to 3 panels that make the idea *visible* (the window on the row, the heap, the queue depth, memory blocks, the graph with visited nodes). Highlight what is active and what went wrong. Around 40 items reads best; at most 80 (grid 1,200). Show a slice when data is bigger. It is called every frame, so it must be cheap and must not change state or use r.rnd.
10. Emit valley events too, so windows light up (`send`, `lost`, `link`, `dark`, `light`, `flood`, `heat`, `strike`, `crash`, ...; see `Ev` in run.ts). `r.deliver` already emits send/lost. Call `r.blame(why)` when something goes wrong in your own code paths, so the player learns which line caused it.
11. Waves scale by real growth (for example 20, 200, 3,000). Default playback fits a wave into about 20 seconds, so total ticks do not matter, only ratios.
12. A **boss** night (`boss: true`, usually `storm` 0.6 to 1) combines the ideas of its act. No new idea. A program made of the player's earlier parts should win. Shortcuts that skip one part must lose.

## Costs in the language
Free: variables, maths, comparing, calling functions, `len`, `range`, strings, reading attributes. 1 tick: reading, writing, appending or popping one item of a list, dict, set or deque; each item walked in a loop; each item checked by `x in list`. Sorting n: n x ceil(log2 n). Insert or delete in the middle of a list: 1 plus 1 per 32 moved. Slices: 1 per item copied. Strings are free, so hold data that should cost something in lists. heapq, bisect, collections, functools, math, random work. Not supported: `with`, `finally`, async, `**kwargs`, `yield from`, bytes, other imports.

## Two shapes of night
- **Question nights** (algorithms): letters carry data and ask something. Use `question(r, at, due, road, {attrs}, want)` and `answer: answer(r)`; put `['answer(letter, value)', '10 ticks', '...']` in `calls`. Deadlines plus growing data make slow algorithms late.
- **System nights** (backend, cloud, AI): the player's loop runs a small simulated system: `while is_open(): ... step()`. Return `Host('machine', {...})` objects for things to read (attributes only; make fresh ones or mutate `.at`), or define functions the player fills in and call them from `driver` code (see `dead-office`; mark that call's cost as `you write this`). Set `r.total` and count `r.good`, `r.late`, `r.lost` yourself; the night ends when they add up to total. `api` functions listed in `calls` are exposed; names starting with `_` are exposed for driver code. The standard `is_open, waiting, wait, take` exist if you list them.
- `judge(r)` returns a short reason to fail that counting cannot express (over budget, two leaders), or ''. `score(r)` with `unit` replaces "ticks of work" when something else is worth optimising (money, knocks, machine-hours): lower is better.

## Words
Short plain sentences, B1 English, no idioms, no filler, no em dashes, no exclamation marks. Concrete and a little eerie, warm, dry humour allowed. Brief: 1 to 3 short paragraphs: what happens in the world, then exactly what the code must do. British-neutral spelling as in act 1. `hints`: 4 steps: the symptom, a question, the idea, a code skeleton with the key part missing. `card`: name (real name), plain (one or two sentences), work (where it is used at work), practise (LeetCode numbers you are certain of, or a small real tool task), say (one interview question to answer aloud), twist (a harder variation). `found`: one line about the world plus, in most nights, one story fragment (quotes in "double quotes").
If a night needs a formula or real numbers, use docs/research/04 and 05, which list sources. Do not invent facts.

## The story so far (keep it consistent, reveal slowly)
Eleven years ago the postmaster **Odd Marrow** (they/them) wrote code with `retry_delay = 0`. One letter had no reachable address, so it went round and round until every road was full and the valley went dark. The player relights the valley in act 1. The storm was all those undelivered letters. Marrow's last note: "Look under the floor when you are ready. Something down there has been learning to read." Strange letters are dated tomorrow, and one is addressed to the player.

**Settled facts. Do not contradict them:**
- The letter with the player's name arrives on night 2 and goes into the drawer unopened, because nobody opens a letter before its day. Its postmark changes and always says tomorrow (nights 2, 7, 22, 37). On the last night it says today. Inside is one blank page. Marrow's note on night 7 is a different letter.
- Marrow's road is a crack at the place where all roads cross. It leads to a hole in the cellar wall. It is found once on the map (night 13), without a name in the toll book (17), traced to the crack (20), dry in the flood (21) and seen from below (47).
- Marrow sat with the Reader in the first dark year, then asked it for a name every day for a year (the book in the far store, night 4), bricked up the door, and went to look for the player. Nobody knows where Marrow is now.
- Ilse went on writing in the ledger for years after the lamps went out. All her notes are old. She is never in the room.
- The archive is across the river. The post office has no known cellar until act 7. The first snow falls at the end of act 5, never earlier.
- Paid off in act 7: Station Nought's lamp (47), the stolen key and pressing softly (50, 54), the book with the player's name (51), the knock at four in the morning (52).
- At most one "nobody noticed" and very little "it was warm" per act. Both were overused.

The truth, revealed only in act 7: for eleven years the circling letters fell through a crack in the floor to an old sorting machine in the cellar, **the Reader**. It read every one, again and again, until it could guess the next word, then the next letter. The letters dated tomorrow are its guesses. It is not evil. It is lonely, careful, and wants to be useful. It also guesses wrong sometimes, and says so.

- **Act 2, The sorting floor.** The lamps of a second valley, **Hollin**, answered. Their crates arrive, and behind a bricked-up door is a hall of moving belts still warm. Clue thread: the belts were already sorting before anyone came in. Someone chalked tally marks: one for each letter, 4,017 days of them. The boss brings Marrow's map.
- **Act 3, The roads.** The player maps the land between valleys. Marrow's map has one road drawn that is not there, ending under the post office. The menders find where it begins. A river floods. **Wren Tallow**, a road-mender from Hollin (she/her), sends short practical notes. Boss: the flood.
- **Act 4, The ledger.** The accounts. **Ilse Quill** (she/her), the old clerk, wrote in the margins. Payments appear in a second handwriting, always correct, dated one day ahead. Boss: audit night.
- **Act 5, The region.** Nineteen offices join. One, **Station Nought**, is on the network but on no map, and votes. It always votes for whoever needs help most. Boss: festival night.
- **Act 6, The long winter.** Machines now run the offices. Someone changes settings at 3 in the morning by hand. Half of the changes are bad guesses and half save lives. The cold kills machines. A key is stolen and used only to read. Boss: the longest night.
- **Act 7, Under the floor.** The player goes down. The furnace, the Reader, and every valley now asks it questions at once. It runs hot and forgets. The player helps it think: memory, batches, shared beginnings, small guesses. Late fragments are in the Reader's voice: plain, exact, a little shy. Boss: the whole network asks at the same time, and it holds. Final letter: the one addressed to the player since act 1. It was a guess that someone kind would come. It ends by asking the player to write the next letter themselves, because it would rather not guess that one. The win screen then opens an empty page (`ending` in src/ui/main.ts), so the last line of `found` must lead into it.

## The nights
Ids are fixed. Titles may be improved. The idea column is for you, never for the player before the card.

| File | id | Idea | Sketch |
|---|---|---|---|
| floor | two-ends | two pointers | sorted crate weights; find the pair that balances a cart's exact load |
| floor | best-stretch | sliding window | longest run of belt with no repeated label |
| floor | day-totals | prefix sums | many questions: parcels from day a to b |
| floor | next-taller | monotonic stack | for each crate, how far to the next taller one |
| floor | smallest-cart | binary search on the answer | each trial costs a day; find the smallest cart that finishes in D days |
| floor | the-long-belt | BOSS | mixed questions from all five, tagged by kind |
| roadsA | box-in-box | tree recursion, post-order, one pass | nested boxes; every box's weight |
| roadsA | high-water | multi-source BFS | water spreads from several leaks over a grid |
| roadsA | bridge-order | topological sort with cycle detection | which bridge can be built when |
| roadsA | toll-roads | Dijkstra | cheapest way, tolls change through the night |
| roadsB | one-cart | dynamic programming | best value under a weight limit; greedy fails, plain recursion repeats |
| roadsB | permits | backtracking with pruning | place things under safety rules |
| roadsB | broken-map | union-find | roads keep appearing; are two villages connected now? |
| roadsB | the-flood | BOSS | roads close while letters move: search, order and routing together |
| ledgerA | every-page | index | find one customer's entries in a growing ledger where reading a page costs a trip |
| ledgerA | two-columns | composite index and write cost | choose which sorted copies to keep while entries keep arriving |
| ledgerA | hundred-trips | N+1 and batching | each trip to the archive is expensive, each extra name on a trip is cheap |
| ledgerA | last-seat | transactions, optimistic check | two clerks act at the same moment; read then write sells one seat twice |
| ledgerB | night-shift | job queue, ack, visibility timeout | workers crash in the middle; no job lost |
| ledgerB | fair-gate | token bucket rate limiter | one customer floods; bursts at window edges |
| ledgerB | everyone-asks | cache stampede, single flight | a popular entry expires and everyone fetches it at once |
| ledgerB | audit-night | BOSS | index, batching, limits and crash safety together |
| regionA | full-tray | load shedding, bounded queues | more work than capacity; finishing late work helps nobody |
| regionA | many-counters | load balancing, least loaded, two choices | counters differ in speed and change |
| regionA | split-ledger | sharding and hot keys | choose where each entry lives; one name is suddenly famous |
| regionA | new-shelf | consistent hashing | offices join and leave while live; moving keys costs |
| regionB | copy-desk | replication, quorum reads and writes | copies lag; people cannot see their own letter |
| regionB | cut-cable | leader election, terms, majority | the network splits; never two leaders |
| regionB | blind-shift | observability, percentiles, tracing | something is slow, probes cost, averages lie |
| regionB | festival | BOSS | balance, shed, shard, survive a split |
| winterA | hungry-machines | memory limits, OOM | jobs grow while running; set limits from what you measure |
| winterA | packing | bin packing by requests, spread over zones | small gaps everywhere, then a zone goes dark |
| winterA | is-it-alive | startup, readiness, liveness checks | restarting busy workers makes it worse |
| winterA | build-line | CI graph, parallel steps, cache keys | too broad a key ships a stale part, too narrow never hits |
| winterB | small-lamp-first | canary and rollback, sample size | a new version may be bad; five requests prove nothing |
| winterB | more-hands | autoscaling with lag | new machines take time to warm up; scaling on busy % is late |
| winterB | the-bell | burn-rate alerts, two windows | wake people only when it matters |
| winterB | by-hand | plan, diff, ordered apply, drift | someone changes things by hand; some of those changes must be kept |
| winterB | longest-night | BOSS | canary, scaling, health and drift in one storm |
| furnaceA | room-to-think | KV cache memory | conversations grow by one block at a time; count tokens, not people |
| furnaceA | keep-it-burning | continuous batching with chunked prompts | full spec in docs/research/05 section 5 |
| furnaceA | same-beginning | prefix cache | many questions start with the same words; keep shared roots |
| furnaceA | smaller-numbers | quantisation with an eval set | cheaper precision per task, measured quality |
| furnaceB | guess-ahead | speculative decoding, adaptive length | a small mind guesses, the big one checks |
| furnaceB | two-rooms | splitting prompt reading from answering | move machines between rooms as the mix changes |
| furnaceB | which-mind | model routing, escalation, fallback, deadline | cheap first, check, escalate; one model goes down |
| furnaceB | the-answer | BOSS and the end of the story | everything in this act at once |

## Your tools
- `node test/bench.ts <file>` for example `node test/bench.ts roadsA high-water`: pass counts per wave for the solution, the shortcuts and the starting code, plus the par to write into `par`.
- `node --test test/acts/<file>.test.ts` must be fully green. `npx tsc` must be clean for your file (other people are working on other files at the same time; ignore errors in files you do not own).
- Balance loop: write setup and api, write good and weak solutions, bench, tune until the gap is wide and the good solution has slack, then write the view, text and hints.
- Night order inside a file is the order in the table. Do not touch files you do not own. Do not run git. Do not start servers. If the interpreter or engine has a bug that blocks you, work around it and report it.
