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
Only touching data costs time.

- **Free:** variables, maths, calling functions, `len`, `range`, `print`, reading and setting attributes, `@property`, making objects. Small records are free too: tuples of up to 8 items and texts of up to 64 characters, to read, walk, copy, slice and compare.
- **1 tick:** reading, writing, appending or popping one item of a list, dict, set or deque; each item walked in a loop or by a function that walks (`sum`, `min`, `max`, `any`, `all`, `map`, `filter`, `zip`, `enumerate`, `join`, `reduce`, itertools); each item checked by `x in list`; each item copied by a slice, `list()`, `tuple()`, `set()`, `dict()`, `copy`, `*` or unpacking. A comprehension pays for what it reads, not for the list it makes. `x in set`, `x in dict` and one call of a `@cache` function cost 1.
- **Longer tuples and texts cost like a list.** A tuple of more than 8 items costs 1 per item read, walked, copied or added to another. A text of more than 64 characters costs 1 per character read, walked, searched, split or sliced; joining texts with `+` costs 1 per 64 characters. A long tuple as a dict or set key costs its length. So `tuple(big)` and `str(big)` are no shortcut.
- **Comparing** two lists, dicts, sets or long tuples with `==` or `<`: 1 per item looked at. `str()`, `repr()` and f-strings of a collection with more than 8 items: 1 per item. `print(big)` is free, it is for looking.
- Sorting n: n x ceil(log2 n). `heappush`: up to 2 x log2 n, `heappop`: about 4 x log2 n. `bisect`: log2 n. Insert or delete in the middle of a list: 1 plus 1 per 32 moved. `[0] * n`: 1 per 32. `combinations`, `permutations` and `product` of a list: 1 per result.
- Known gap: objects that point to each other (`node.next`) and small tuples inside small tuples are free to walk. If a night needs that walk to cost something, charge for it in your own call.

**Works like Python 3.14:** classes with several bases, `super()`, all the usual `__x__` methods, `@property` with setter, `@staticmethod`, `@classmethod`, `@dataclass` (`order`, `frozen`, `field`, `default_factory`, `replace`, `asdict`), `Enum` and `auto`, `ABC` and `@abstractmethod`, `namedtuple`, `NamedTuple`, `typing` (names only, no checks), `with`, `try`/`finally`, `raise ... from`, `match` (values, tuples, classes, dicts, `|`, `if`, `*rest`, `_`), `*args`, `**kwargs`, keyword-only arguments, generators with `send`, `throw`, `close` and `yield from`, `functools`, `itertools`, `operator`, `collections`, `contextlib` (`contextmanager`, `suppress`), `heapq`, `bisect`, `math`, `random`, `copy`, `string`.

**Not supported:** async, bytes, complex numbers, files, threads, `time`, `json`, `re`, decorators from other libraries, extending built-in types (`class A(list)`, `IntEnum`), `def f[T]`, `except*`, `__init_subclass__`, `.format()` and `%` on text (use f-strings), `return` or `break` inside `finally`, whole numbers above 2^53 (use `pow(a, b, m)` or a small modulus).

**Night calls** take their arguments by position or by the names written in `calls`: `make(step, key)` allows `make(key=1, step=2)`. Mark an optional one as `key=0` or `[key]`, and any number as `*items`. Missing, extra and unknown arguments get a clear error before your function runs. Methods of a `Host` get the same with `method('start(job, at=0)', fn)` from the kit. The wave ends by itself the moment `good + late + lost` reaches `total`, at the same tick at any speed.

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

## Part two
Eight more acts. Everything above still holds. They open after act 1, in any order, so the player may meet them **before** act 7: never mention the Reader, the furnace, who dates the letters, or any other secret of acts 2 to 7.

Story: these are other places beyond the region. In each, somebody was there before the player and quietly mended one thing, and left a small mark: a lamp with two flames. It was **Tamsin Reed** (she/her), Marrow's apprentice, who walked out the morning after the valley went dark and has been mending things for eleven years because she believes the dark was her fault: she had seen `retry_delay = 0` and said nothing. The name appears only in the couriers act; before that only the mark, a habit (she always leaves the kettle full), and one line of her handwriting per act. In the last boss her last errand is found: a letter to Marrow she never sent. The player may send it.
Each place has one host: the toolmaker **Bram Oakes** (he/him, sells to people who change their minds); the planner **Isolde Fenn** (she/her, asks "how many?" before anything else); the climb has no host, only carved puzzles; the librarian **Corvin Ash** (they/them, has seen one fire); the line-keeper **Nell Harrow** (she/her, trusts nobody, kindly); the clockmaker **Pim Vesper** (they/them, laughs a lot); the weather keeper **Agnes Thorne** (she/her, says "probably" and means a number); the courier master **Joss Merrin** (he/him, tired). Use the existing `place` values: pick what fits, but never `furnace`: it belongs to act 7.

Story facts that must agree when you change a text:
- Introduce a host once, in the first file of the act. The kettle, the mark and a mended thing are three different traces: use one or two of them on a night, not all three, and keep the mark to about half of the nights of an act.
- One line of her handwriting on the last night of each act, always small and careful, each about a different way of saying nothing: `the-commission` let it bend, `the-exhibition` the wrong number, `the-summit` the climb, `the-fire` a number kept in the head, `the-break-in` the open door, `two-jobs` one beat, `changed-weather` waiting to be asked.
- She stayed one winter with Bram and with Nell, and one autumn with Joss. `share-the-bill` (only hot water) pays off in `the-commission`. A warm kettle means that she is near: `middle-one`, `best-line`, `last-errand`.
- The ticked list in `long-road` names real things from other nights: the bell rope, seat 12, the bindery press, the far gauge, the hut in the fog, the clock without an owner. Its last line, without a tick, is "Send Odd the letter."
- In `last-errand` the letter has no date and was never sealed. `send_on(LETTER)` lights a village, changes the board and prints one line. It never changes the result.
- When Agnes says probably, she means nine times in ten.

Rules on top: LLD nights test design, so the driver calls the player's classes and later waves add a requirement that is stated in the brief from the start in the owner's words, never a surprise. HLD nights are systems the player's code runs, with real units (requests per second, bytes, milliseconds) and a cost. AI nights may simulate a model with seeded guesses, and the card must say that. ML nights must be the real mathematics on small data. Security nights teach defence.

| File | id | Idea | Sketch |
|---|---|---|---|
| lldA | many-shapes | open for change: strategy objects | a cart yard: pricing and placing rules, and each wave the owner adds a rule. Code full of if-chains breaks, small swappable rules survive |
| lldA | step-back | command pattern, nested undo | a key-value shelf with begin, commit and undo, nested; copying the whole shelf at every begin is too slow |
| lldA | who-listens | publish and subscribe | many listeners join and leave during delivery; one is slow, one throws; the others must still hear |
| lldA | the-right-door | state machine | a coin machine: what is allowed depends on the state; flags contradict each other, a table of states does not |
| lldB | share-the-bill | ledger invariants, settling debts | friends split costs; the pennies must add up exactly; settle with few payments |
| lldB | the-lift | elevator scheduling (LOOK), separating policy from mechanism | nearest-first starves the top floor |
| lldB | keep-the-seat | holds with expiry, clean resource model | seats held for a few minutes, paid or released; double booking and leaked holds |
| lldB | the-commission | BOSS, machine coding | one shop system whose requirements grow in each wave; the design must bend, not break |
| hldA | short-names | URL shortener: id generation, cache, read-heavy | collisions, guessable ids, hot links |
| hldA | morning-paper | feed: fan-out on write or on read, mixed for famous writers | one writer has a million readers |
| hldA | half-a-word | typeahead: precomputed top results by prefix | answers must arrive before the next key press |
| hldA | nearest-cart | ride matching: geographic grid, neighbours, stale positions | checking every cart is too slow; the nearest cell misses carts just over the line |
| hldB | say-it-once | notifications: outbox, dedupe, priority, provider fallback | nobody hears an alarm twice, or not at all |
| hldB | long-parcel | large file upload: chunks, resume, content hash | the line drops near the end of a huge parcel |
| hldB | who-is-here | chat: ordering per conversation, connection routing, presence with heartbeats | messages arrive out of order at two windows |
| hldB | the-exhibition | BOSS, whole design with a budget | estimate, then place caches, copies, queues and shards for a stated load and cost; the load shifts |
| dsaA | first-letters | trie | many words, many questions about beginnings |
| dsaA | middle-one | median with two heaps | the middle of a growing row |
| dsaA | crossing-hours | intervals: sort, merge, sweep | the most ferries at once, and the free gaps |
| dsaA | highest-lamp | monotonic deque | the highest value in every window of k |
| dsaB | two-spellings | edit distance, 2D dynamic programming | how many slips of the pen between two names |
| dsaB | coin-drawer | unbounded knapsack | fewest coins; greedy fails |
| dsaB | not-both | tree dynamic programming | guards on a tree of huts, never two neighbours |
| dsaB | odd-one | XOR and bit masks | find the letter without a pair with no memory |
| dsaC | live-totals | Fenwick tree or segment tree | sums of ranges while values change |
| dsaC | find-the-phrase | KMP or rolling hash | a pattern in a very long text |
| dsaC | turn-the-chain | linked list: reverse, middle, cycle, in place | a chain of carts, only two hooks to hold |
| dsaC | one-rope | minimum spanning tree | join all huts with the least rope |
| dsaC | the-summit | BOSS | mixed questions where the kind is not named |
| storeA | write-first | write-ahead log and crash recovery | the lamp goes out in the middle of a write |
| storeA | shelves-that-split | B-tree: wide nodes, few page reads | a tall thin tree makes too many trips |
| storeA | pile-then-sort | LSM tree: memtable, sorted runs, compaction, Bloom filter | fast writes, slow reads, and the price between them |
| storeA | two-readers | MVCC snapshots | a long reader must see one moment while writers go on |
| storeB | the-long-strip | Kafka-like log: partitions, keys, offsets, consumer groups | order per key, and restart without losing or repeating |
| storeB | late-rain | event time, windows, watermarks | records arrive late; when is an hour closed |
| storeB | half-done | saga with compensation, outbox | three offices, no shared transaction, one refuses |
| storeB | only-the-column | columnar storage, run lengths, skipping blocks | sum one column of a wide ledger |
| storeB | the-fire | BOSS | log, snapshots, streams and recovery together |
| wireA | lost-in-fog | TCP: sliding window, acknowledgement, backing off when the line is full | one at a time is slow, all at once drowns the line |
| wireA | whose-turn | CPU scheduling: time slices, priorities, ageing | short jobs behind a long one |
| wireA | small-table | paging and page replacement (clock), thrashing | not everything fits in memory |
| wireA | four-keys | deadlock, lock order | two clerks each hold what the other needs |
| wireA | many-waiting | event loop and non-blocking work | a thousand slow callers and one clerk |
| wireB | kind-stranger | injection, keeping data apart from commands | a name that is also an order |
| wireB | the-stolen-list | password storage: salt, slow hash | the list will be stolen; make it useless |
| wireB | signed-pass | signed tokens, expiry, revocation | passes that can be checked without asking the office |
| wireB | only-yours | authorisation on every object, least privilege | a valid pass, and somebody else's letter |
| wireB | the-break-in | BOSS | spot, contain and survive an attack while honest people are served |
| pyA | a-little-at-a-time | generators and lazy pipelines | the whole list never fits |
| pyA | the-shared-page | mutability, aliasing, default arguments, copying | one clerk's note appears in everybody's book |
| pyA | wrapped | closures and decorators | add timing, retry and memory to twenty functions without editing them |
| pyA | own-rules | __eq__, __hash__, __lt__, iterators | two equal keys that the dict thinks are different |
| pyA | two-jobs | BOSS, cooperative scheduler from generators | the machine inside asyncio, built by hand |
| mlA | best-line | linear regression with gradient descent | the step size: too small never arrives, too big flies away |
| mlA | seen-before | train and test split, overfitting, regularisation | perfect on old weather, useless tomorrow |
| mlA | rare-fever | precision, recall, threshold by cost, rare classes | 99% right and never useful |
| mlA | twenty-questions | decision tree, information gain | which question first |
| mlB | who-is-near | k-means and nearest neighbours, scaling features | metres and grams in the same distance |
| mlB | blame-backwards | backpropagation in a tiny network | which weight was at fault |
| mlB | word-distances | embeddings, cosine similarity | words that keep the same company |
| mlB | which-word-matters | attention, by hand | who does the word it point at |
| mlB | changed-weather | BOSS: leakage, drift, retraining, rollback | the world moved and the model did not |
| agentsA | first-errand | the agent loop: observe, choose a tool, act, stop | a courier that never knows when it is done |
| agentsA | small-satchel | context limits: what to keep, summarise, look up again | the satchel is full and the address was at the bottom |
| agentsA | right-page | retrieval: chunking, keyword plus meaning, reranking, saying I do not know | a confident answer from the wrong page |
| agentsA | forged-note | prompt injection, trust levels, tool permissions | a letter that gives the courier orders |
| agentsB | ask-or-act | approval for irreversible actions, safe retries | which errands need a human yes |
| agentsB | many-couriers | planning, parallel subagents, combining results, cost | five couriers bring back the same thing |
| agentsB | was-it-good | evaluation: test sets, checks before judges, sample size | did the change make it better |
| agentsB | long-road | durable agents: checkpoints, resume, no repeated side effects | the courier sleeps in the snow and must go on |
| agentsB | last-errand | BOSS | a long job with tools, memory, forged notes, crashes and a budget |

## The workshop: real tools, outside the browser
`workshop/<track>/NN-name/` holds one exercise. Tracks: rust, cpp, python, machine, sql, devops. The game cannot compile Rust or C++, so these run on the player's own computer (Windows 11, Git Bash, rustc 1.100 with edition 2024, g++ 16 MinGW, Python 3.14, Node 22 or newer, Docker may be off). Nothing may need a download, an account or admin rights.
- `task.md`: a short story line from the same world, then exactly what to do, then "Why it matters at work". The idea may be named here: this is practice, not discovery.
- `task.<ext>`: the file the player edits. It must fail its check as shipped, for a reason that teaches something. Never give the answer in a comment.
- `check.<ext>`: the test. rust: `include!("task.rs");` plus `#[cfg(test)]` tests, run with `rustc --edition 2024 --test`. cpp: includes "task.cpp", own small asserts, run with `g++ -std=c++23 -O2 -Wall -Wextra`. All other tracks: `check.py`, standard library only, run with the task's folder as the working directory. It prints friendly lines about what is wrong and ends with exit code 0 or 1. It must finish in under 20 seconds, work offline, change nothing outside its own folder and temporary folders, and never touch the player's git settings, Docker containers or images.
- `hints.md`: 3 steps separated by a line with `---`.
- The answer goes to `solutions/workshop/<track>/NN-name/` with the same task file name. Some tempting wrong answers go beside it as `wrong-a.<ext>`: the check must refuse them.
- The player's own copy lives in `workshop/mine/` (ignored by git), so the originals stay clean.

## Part three
Sixteen more acts. Everything above still holds. They open after act 1 in any order, so the player may meet them before acts 2 to 15: never mention the Reader, the furnace, who dates the letters, Tamsin, the lamp with two flames, or any other secret of the earlier acts.

Story: down the river, past the last valley, lies the coast. Its harbour city **Lowmere** went quiet too. Its people were builders, and they left things half finished and still running. Each act is one house of Lowmere with one host. Every clear night a lighthouse far out on the water, **the Far Light**, blinks a message that nobody can read. The last night of each act gives the player exactly one word of it, with its place, in the `found` text, in this form: `The seventh word is YOU.` Never print more than your own word, never the whole message, and never hint at what it says. The player puts it together alone. No villain. Nobody died. The people of Lowmere are practical, funny and proud of their work. Do not invent facts about other houses.

| Act key | House | Host | Its word |
|---|---|---|---|
| volt | The lamp works (electronics) | Hessa Brandt (she/her), burns her fingers and keeps going | 1 WE |
| logic | The silent machine (from gates to a computer) | Orrin Pell (he/him), answers only yes or no | 2 KEPT |
| metal | The engine room (embedded systems) | Juno Marsh (she/her), sleeps between interrupts | 3 A |
| robot | The walking yard (robotics) | Tobias Rook (he/him), talks to his machines | 4 WINDOW |
| sig | The listening post (signals and codes) | Mirela Voss (she/her), hears what others call noise | 5 LIT |
| cloud | The weather balloons (cloud) | Anselm Grey (he/him), always knows what it costs | 6 FOR |
| web | The front counter (web and APIs) | Lotte Finch (she/her), has seen every kind of request | 7 YOU |
| dist | The seven bells (distributed systems) | Brother Ives (he/him), rings only when most agree | 8 TOO |
| dsx | The deep stair (advanced DSA) | no host, only numbered steps | 9 COME |
| deep | The mirror room (more machine learning) | Sunniva Holt (she/her), distrusts her first idea | 10 WHEN |
| llm | The word mill (language models from inside) | Caspian Lorne (he/him), collects endings | 11 THE |
| lang | The translators (compilers and runtimes) | Yara Quist (she/her), means exactly what she says | 12 RIVER |
| pixel | The picture house (graphics and games) | Fen Albright (they/them), only believes what they see | 13 FREEZES |
| book | The exchange (trading systems) | Viggo Stahl (he/him), polite, fast, never late | 14 AND |
| quant | The dice house (probability and quantitative finance) | Delphine Marsh (she/her), Juno's aunt, offers bets | 15 BRING |
| fast | The short wire (low latency) | Piet Okker (he/him), counts everything twice | 16 BREAD |

Story facts of part three that must agree when you change a text:
- "Lighthouse" means only the Far Light. No machine, house or graph node that the story talks about is called that.
- Only the 16 boss nights print a word. No other `found` text may sound like a piece of the message, and no text says that hosts have compared their words. Delphine's 200 nights and Fen's film are about their own word only.
- Nobody keeps the deep stair, but on one part of it (meet-above) people live.
- Juno Marsh is Delphine's niece. Viggo's exchange looks across the harbour to an older hall with a bigger book.
- Each running joke belongs to one host: Piet counts twice, Orrin says yes or no, Fen must see it, Sunniva distrusts her first idea, Anselm names the price.
- The workshop tracks have the same hosts: `hft` Viggo and Piet, `embedded` Juno, `go` Lotte, `ts` Yara, with Lotte in the last exercise. They never mention the Far Light.

Rules on top. The numbers and formulas are real: check them with real Python. Simulated money only, invented names of goods, no real tickers, no advice; the card of a trading night says what the simulation leaves out (fees, slippage, hidden orders, other fast traders). Electronics and embedded nights are simulated: state units (volts, amps, ohms, farads, microseconds) and remind the player on a card where real parts differ or mains voltage is dangerous. Hardware registers, pins and buses are Host objects with calls, so the player writes firmware in Python and the card shows the C name of the idea. Security stays defence only.

The cloud act may take scenarios from the campaign of Server Survival by Kostyantyn Pshenychnyy and contributors (MIT). There the player places boxes; here the player writes the rule inside the box. Use our own words, names and numbers. The notice is in CREDITS.md.

| File | id | Idea | Sketch |
|---|---|---|---|
| voltA | just-enough | Ohm's law, resistor for a lamp, power | too much current burns the lamp, too little and nobody sees it; the supply sags |
| voltA | half-of-it | voltage divider and loading | read a sensor with a divider; the thing you connect changes the answer |
| voltA | slow-to-fill | RC charging, time constant | wait the right time; use it to smooth a noisy switch |
| voltA | small-hand | transistor as a switch, flyback diode, PWM for power | a weak pin must drive a heavy coil, and the coil bites back |
| voltB | how-many-steps | ADC resolution, sampling, averaging, reference | read a temperature well with few steps and noise |
| voltB | hold-it-there | feedback amplifier and regulator, stability | gain too high rings, too low sags |
| voltB | the-power-cut | BOSS | a battery, a sun panel and loads to keep alive through the night: budget, charging, brown-out |
| logicA | only-nand | every gate from one gate | fewest gates and shortest path |
| logicA | carry-the-one | adder, carry look-ahead, two's complement | the slow carry arrives after the answer is read |
| logicA | remember-this | latch, flip-flop, register, set-up time | a circuit that keeps a bit, and a clock that is too fast |
| logicA | what-next | finite state machine in hardware, counters | a lock or a crossing with safe states |
| logicB | small-mind | ALU, instruction decode, fetch and execute | write the control of a tiny processor |
| logicB | words-to-numbers | assembler, two passes, labels | jumps forward to labels not seen yet |
| logicB | four-at-once | pipeline, hazards, forwarding, branch guess | the next step needs a result that is not ready |
| logicB | the-silent-machine | BOSS | a program for the machine you built, under a cycle budget |
| metalA | do-not-wait | non-blocking loop and timers | delay() makes it deaf |
| metalA | knock-knock | interrupts, volatile, atomic sections, short handlers | a counter torn in two between two reads |
| metalA | one-press | debounce with a state machine | one press counts as nine |
| metalA | round-and-round | ring buffer between interrupt and main loop, overrun, DMA idea | bytes lost while the program is busy |
| metalB | two-lines | I2C and SPI: address, acknowledge, stuck bus, retries | a sensor that holds the line down |
| metalB | who-goes-first | RTOS tasks, priority inversion and inheritance, rate monotonic | the important task waits for the least important |
| metalB | asleep-mostly | sleep modes, duty cycle, energy budget, watchdog | two years on one battery, and wake up when stuck |
| metalB | new-heart | BOSS, update over the air: two slots, checksum, signature, rollback, power loss at any step | never end up with a dead machine |
| robotA | steady-now | PID, windup, derivative kick | overshoot, then a motor that is already at full power |
| robotA | where-am-i | odometry drift, fusing with a landmark | small errors grow into metres |
| robotA | two-liars | complementary filter and one-dimensional Kalman filter | a gyroscope that drifts and a level that shakes |
| robotA | reach-for-it | inverse kinematics of a two-part arm, singular poses | two answers, or none |
| robotB | follow-the-line | pure pursuit and look-ahead distance, speed in bends | too near wobbles, too far cuts corners |
| robotB | through-the-yard | planning with A star on a cost map, inflation, replanning when a crate moves | the shortest way scrapes the wall |
| robotB | a-thousand-guesses | particle filter localisation, resampling, kidnapped robot | the map has two rooms that look the same |
| robotB | the-night-shift | BOSS | many robots, one yard: tasks, reservations, no deadlock, charging |
| sigA | too-few-looks | sampling and aliasing, Nyquist, low-pass before sampling | a fast light seems to turn slowly backwards |
| sigA | which-notes | discrete Fourier transform, then the fast one | find the bells inside a noise |
| sigA | clean-it | FIR and moving average, delay against smoothness | too smooth arrives too late |
| sigB | one-wrong-bit | parity, CRC, Hamming code, interleaving for bursts | find and repair a flipped bit |
| sigB | fewer-marks | Huffman and run lengths, LZ77 idea | the same message in half the lamp blinks |
| sigB | the-far-light | BOSS | synchronise, filter, decode and correct a signal through storm noise. Its word is LIT |
| cloudA | near-the-door | CDN: cache keys, TTL, purge, origin shield | the same picture carried across the sea a thousand times |
| cloudA | grow-in-time | autoscaling with cold starts, pre-warming, scheduled scaling | the new one is ready after the crowd has gone |
| cloudA | pay-for-what | serverless against always-on, reserved and spot capacity | the cheapest choice changes with the load |
| cloudA | nothing-lost | queue visibility time, retries, dead-letter queue and redrive | one poisoned message blocks the rest |
| cloudB | who-may | identity policies: deny wins, least privilege, short-lived roles | one wildcard opens every door |
| cloudB | which-street | subnets, longest prefix match, route tables, security groups | a private shelf that the whole world can reach |
| cloudB | one-tells-many | publish and fan out, slow subscriber, filters, isolation | the slow reader must not stop the fast one |
| cloudB | two-coasts | BOSS | regions, DNS failover with TTL, replication lag, RPO and RTO, a budget |
| webA | have-you-got | HTTP caching: ETag, max-age, stale-while-revalidate, Vary | send the page only if it changed |
| webA | page-by-page | cursor pagination, filters, stable order, limits | rows move while the reader turns pages |
| webA | old-friends | API versioning and compatible change, unknown fields, deprecation | an old client that never updates |
| webA | ask-once | GraphQL-style nested queries, N plus one, batching loader, depth limit | one question makes a thousand trips |
| webB | someone-vouches | OAuth authorisation code with PKCE and state, scopes, refresh rotation | a stolen code must be useless |
| webB | sealed-line | TLS idea: key exchange, certificate chain, expiry, hostname, replay | a polite stranger in the middle |
| webB | call-me-back | webhooks: signature, timestamp, retries, out of order, idempotent | the same call three times, one of them false |
| webB | the-front-counter | BOSS, streaming with backpressure, limits, partial failure | an API gateway that must stay polite under load |
| distA | the-same-diary | Raft log replication, commit index, leader change, log repair | two leaders wrote different pages |
| distA | old-key | leases and fencing tokens | a sleeper wakes and still believes they hold the lock |
| distA | what-came-before | Lamport and vector clocks, conflicts | two clocks that disagree about an order |
| distA | both-off-duty | isolation levels, write skew, lost update, serialisable check | each rule was kept, and together they broke it |
| distB | they-will-agree | CRDTs: counters, sets, text idea | edits from two ships without a line between them |
| distB | whisper-round | gossip, failure detection with suspicion | who is alive, when nobody can ask everybody |
| distB | find-every-word | inverted index, posting lists, ranking with BM25, segments | search a harbour full of letters |
| distB | the-seven-bells | BOSS | a small replicated store that stays correct through splits, checked for linearisability |
| dsxA | only-the-kth | quickselect, bad pivots, median of medians idea | sorting everything to find one |
| dsxA | which-first | interval dynamic programming | the order of cutting changes the price |
| dsxA | every-choice | bitmask dynamic programming | visit twelve houses, shortest round |
| dsxA | round-in-circles | strongly connected components, condensation | streets that all lead back |
| dsxB | paid-to-walk | Bellman-Ford, negative cycles | a road that gives money back, and a loop that is too good |
| dsxB | how-much-through | maximum flow and minimum cut, matching | the narrowest place decides |
| dsxB | meet-above | lowest common ancestor by binary lifting, rerooting | many questions about a tall family tree |
| dsxB | the-deep-stair | BOSS | mixed hard questions where the kind is not named |
| deepA | yes-or-no | logistic regression, cross-entropy, calibration, class weights | a line that says how sure it is |
| deepA | many-small-ones | boosting and bagging, learning rate, early stop | many weak judges beat one strong one |
| deepA | fewer-numbers | PCA by power iteration, scaling first | thirty gauges that say three things |
| deepA | small-window | convolution, stride, sharing weights, pooling | find the same mark anywhere in a picture |
| deepB | downhill-faster | momentum, Adam, normalisation, learning rate schedule, exploding gradients | a narrow valley that throws you from side to side |
| deepB | is-it-better | A/B tests: power, sample size, peeking, multiple tests, CUPED idea | stop early and fool yourself |
| deepB | you-may-like | matrix factorisation, implicit feedback, cold start, ranking metrics, feedback loops | recommend books in a harbour library |
| deepB | the-mirror-room | BOSS, an ML system: features at serving time, leakage, skew, retraining, rollout | good in the test, bad in the harbour |
| llmA | in-pieces | byte pair encoding, spaces, unknown text | cut words so that common ones are cheap |
| llmA | how-bold | temperature, top-k, top-p, repetition | boring, or mad |
| llmA | where-it-stands | positions: sinusoidal and rotary, long contexts | the same words in another order |
| llmA | small-change | LoRA: low rank update, merging, what to freeze | teach the mill one accent without rebuilding it |
| llmB | which-is-better | reward from pairs (Bradley-Terry), DPO, reward hacking | it learns to please the judge instead of the reader |
| llmB | near-enough | approximate nearest neighbours: HNSW graph, recall against time | find the closest of a million quickly |
| llmB | only-valid | constrained decoding with a grammar, tool calls, MCP-style discovery | the answer must always fit the form |
| llmB | the-word-mill | BOSS, training across machines: data and tensor parallel, gradient accumulation, checkpoints, a slow worker, a dead one | |
| langA | into-words | tokeniser, longest match, positions for errors | |
| langA | what-binds | expression parser with precedence, syntax tree | |
| langA | does-it-fit | type checking and simple inference | catch the mistake before the night begins |
| langA | small-steps | bytecode compiler and stack machine | |
| langB | who-still-holds-it | garbage collection: reference counts, cycles, mark and sweep, generations | |
| langB | hot-path | optimising: constant folding, dead code, inline cache, when a JIT pays | |
| langB | any-pattern | regular expressions with an automaton, catastrophic backtracking | one bad pattern stops the whole office |
| langB | the-translators | BOSS | a small language from text to running program under a budget |
| pixelA | one-frame | game loop: fixed step with interpolation | fast machines run the show faster |
| pixelA | did-they-touch | collision: broad phase with a grid, swept tests, tunnelling | the fast ball passes through the wall |
| pixelA | from-here | vectors, matrices, projection, order of transforms | draw a cube as seen from the last row |
| pixelB | what-is-hidden | rasterising a triangle, depth buffer, back faces | |
| pixelB | who-did-what | netcode: prediction, reconciliation, lag compensation idea | two players, one ball, and a long wire |
| pixelB | the-picture-house | BOSS | a small show with moving things under a frame budget: culling, pooling, level of detail |
| bookA | first-in-line | matching engine: price-time priority, partial fills, cancel in constant time | the queue at one price, and a cancel in the middle |
| bookA | from-the-tape | rebuild the order book from a feed: sequence numbers, gaps, two lines A and B, snapshot recovery | one lost message and every price after it is a lie |
| bookA | both-sides | market making: spread, inventory skew, adverse selection | you buy all day, just before it falls |
| bookA | place-in-line | queue position, order types (limit, immediate or cancel, post only), maker and taker fees | |
| bookB | without-a-ripple | execution: TWAP, VWAP, participation, market impact, implementation shortfall | sell a shipload without moving the price |
| bookB | before-it-leaves | pre-trade risk checks, position and loss limits, kill switch, runaway orders, idempotent order ids | the check must be fast and never skipped |
| bookB | they-move-together | pairs: spread, z-score, hedge ratio, break of the relation, costs | |
| bookB | the-opening-bell | BOSS, tick to trade | feed, book, quote, risk and orders together through an opening auction and a shock |
| quantA | a-fair-price | expected value, variance, conditional probability, linearity | she offers bets, take only the good ones |
| quantA | how-much | Kelly fraction, ruin, half Kelly, uncertain edge | a good bet played too big |
| quantA | what-you-know-now | Bayes, updating, selection effects | |
| quantA | walk-home | random walks, martingales, stopping times, gambler's ruin, Markov chains | |
| quantB | the-right-to-buy | options: payoff, replication, binomial tree, Black-Scholes, delta and gamma hedging | price it by building it, not by guessing the future |
| quantB | a-million-nights | Monte Carlo: error as one over root n, control variates, antithetic, seeds | |
| quantB | eggs-and-baskets | covariance, correlation, minimum variance portfolio, shrinkage, risk | |
| quantB | the-dice-house | BOSS, honest backtest: lookahead, survivorship, costs, many tries, out of sample, deflated Sharpe idea | the best of a thousand strategies is luck |
| fastA | next-to-it | cache lines, stride, arrays of fields against array of records, prefetch | the same sum, eight times slower |
| fastA | do-not-touch | false sharing, padding, ownership of a line between cores | two counters that have nothing to do with each other |
| fastA | guess-the-road | branch prediction, sorted data, branchless choice | |
| fastA | one-writer | single producer single consumer ring, acquire and release, cached indexes | |
| fastB | nothing-new | no allocation on the hot path: pools, arenas, fixed-point prices, warm-up | |
| fastB | the-slowest-one | tail latency, histograms, coordinated omission, jitter, pinning, busy polling | the average is lovely and the 99.9th is a disaster |
| fastB | read-without-asking | seqlock, read-copy-update idea, the ABA problem | |
| fastB | the-short-wire | BOSS | a budget of nanoseconds from packet to order: decode, book, decide, send; spend it well |

Workshop tracks of part three: `hft` (C++23, `check.cpp`), `embedded` (C11 compiled with gcc on the computer against simulated registers, `check.py`), `go` (standard library only, offline, `check.py`), `ts` (TypeScript run by Node with types removed, `check.py`).
