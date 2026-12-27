# 04. DSA, backend and system design as game mechanics

Date: 2026-12-27. Labels: **[S#]** = checked in a source (list at the end). **[RUN]** = I ran it in Python 3.14.7. **[IDEA]** = my design choice. The level map (section 4) is all [IDEA]; the concepts behind it carry sources in section 2.

Working world (replaceable): a **parcel depot**. Parcels are records, shelves are storage, couriers are workers, branches are servers. One small shed grows into a city network, so the same code gets reused at a larger scale.

## 1. What to teach first (DSA)

NeetCode's public site data marks which problems belong to each list. I counted them [S1]:

| Topic | Blind 75 | NeetCode 150 | | Topic | Blind 75 | NeetCode 150 |
|---|---|---|---|---|---|---|
| Trees | 11 | 15 | | Stack | 1 | 7 |
| Graphs (basic + advanced) | 7 | 19 | | Binary search | 2 | 7 |
| DP (1-D + 2-D) | 12 | 23 | | Heap | 1 | 7 |
| Arrays and hashing | 8 | 9 | | Sliding window | 4 | 6 |
| Linked list | 6 | 11 | | Intervals | 5 | 6 |
| Backtracking | 2 | 9 | | Two pointers | 3 | 5 |
| Greedy | 2 | 8 | | Tries | 3 | 3 |

(Bit manipulation and maths are left out of this table.) Medium problems dominate: 49 of 75 and 101 of 150 [S1].

- These counts show what list authors teach, **not** how often companies ask it.
- Tech Interview Handbook rates arrays, strings, sorting/searching, matrix, trees and graphs high; hash table, heap, stack, queue and intervals mid; DP low [S2]. So DP is big in lists but not first in priority.
- One blog mapped company tags on 450+ hand-picked problems. LRU Cache had the most (19 companies); prefix sum had 8 [S3]. Weak evidence: hand-picked set, and the author sells a course.
- I found no reliable "X% of interviews ask Y" figure. Ignore blog percentages.

**Order by prerequisite.** A third-party guide to the NeetCode roadmap gives: hashing, two pointers, sliding window, stack, binary search, linked list, trees, tries, heap, backtracking, graphs, DP, greedy, intervals. Its reason: later topics use hash maps, and trees are a simpler case of graphs [S4]. I follow this, but move prefix sum early and heap before graphs (Dijkstra needs it) [IDEA].

## 2. Backend and system design topics that matter

One interview guide lists these core concepts: networking, API design, data modelling, indexing, caching, sharding, consistent hashing, CAP, and numbers to know [S5]. Its question list includes Rate Limiter, Job Scheduler, Distributed Cache, Ticketmaster, Payment System and Flash Sale [S6].

| Topic | Fact the mechanic must respect | Source |
|---|---|---|
| HTTP methods | PUT, DELETE and safe methods are idempotent; POST is not on that list | S7 |
| Index | Every index adds work to writes. A multi-column index works best when leading columns are constrained | S8, S9 |
| Isolation | PostgreSQL defaults to Read Committed. Repeatable Read and Serializable need the app to retry on conflict | S10 |
| Cache | Redis LRU is approximate (samples keys); LFU can hit better in some cases | S11 |
| Queue | SQS standard queues can deliver a message twice, so consumers must be idempotent. Unfinished messages reappear after a visibility timeout (default 30 s) | S12, S13 |
| Idempotency key | Stripe (API v1) stores the first result and returns it for the same key; keys may be removed after 24 h | S14 |
| Retries | 3 layers with 4 attempts each = 64 calls on the database. Google caps client retries at 10% of requests | S15, S16 |
| Jitter | Backoff without jitter was the "clear loser" in AWS's simulation | S17 |
| Rate limiting | AWS API Gateway uses a token bucket (rate + burst) | S18 |
| Queue backlog | Once arrivals exceed processing, a queue flips into a slow mode | S19 |
| Load balancing | Picking the emptier of two random servers cuts maximum load from about log n / log log n to about log log n | S20 |
| Consistent hashing | A node joining or leaving affects only its neighbours; virtual nodes even out load | S21 |
| Hot partition | A DynamoDB partition is limited to 3,000 read and 1,000 write units/s | S22 |
| Replication | PostgreSQL streaming replication is asynchronous by default, so a replica can be slightly behind | S23 |
| Quorum | R + W > N gives quorum-like behaviour; Dynamo's common setup is (3,2,2) | S21 |
| Consensus | Raft works while a majority is up: 5 servers survive 2 failures | S24 |
| CAP | "CP/AP" labels mislead; CAP covers one register and only partitions | S25 |
| Observability | Golden signals: latency, traffic, errors, saturation. Averages hide the tail | S26 |

Best single book: *Designing Data-Intensive Applications*. I could only open its landing page [S27], so no chapter is cited here.

## 3. Concept chains (one world, growing) [IDEA]

| Chain | Steps | What forces the next step |
|---|---|---|
| **Lookup** | hash map → LRU cache → cache server → sharded cache → consistent hashing | memory full → many workers → one box full → adding a box empties the cache |
| **Order** | heap → scheduler → job queue → retries + idempotency → backpressure | live arrivals → worker dies → job runs twice → queue never drains |
| **Search** | binary search → sorted file → B-tree index → composite index → shard key | data on disk → two filters → one machine full |
| **Window** | sliding window → hit counter → token bucket → shared rate limiter | bursts → many gates |
| **Graph** | BFS → topological sort → Dijkstra → service call graph → cascading failure | order matters → weights → nodes fail |
| **Truth** | variable → transaction → replica → quorum → leader election | two writers → machine lost → network cut |

Rule: the player **imports their own earlier code**. Their level 8 heap runs the level 19 queue. If it was slow, it hurts them again.

## 4. Level map (30 levels)

★ = first playable version. "LC" = LeetCode number, for transfer practice. Numbers after a title are prerequisites.

### Chapter 1: The Shed (DSA)

| # | Level, concept | Situation → what the player writes | Naive way → visible failure | Win metric | Interview type; transfer check |
|---|---|---|---|---|---|
| 1★ | **Claim Desk**: hash map | Customers show a tag → build a tag-to-shelf map | Walk all shelves each time → the queue leaves the door | ops per customer stays flat as n grows | Pair/duplicate problems; LC 1, 217 |
| 2 | **Two Ends**: two pointers (1) | Pair light and heavy crates on a sorted belt | Try every pair → belt jams | ops ≈ n | LC 167, 42 |
| 3 | **Best Stretch**: sliding window (1,2) | Find the longest belt stretch with no repeated label | Restart at each position → scanner lags behind the belt | each item read at most twice | LC 3, 76 |
| 4 | **Day Totals**: prefix sum (1) | Answer "parcels from day a to b" | Re-add each range → answers arrive late | 1 subtraction per query | LC 303, 560 |
| 5 | **Stack Yard**: monotonic stack | For each crate, find the next taller one | Look ahead from each crate → crane sweeps repeatedly | each crate pushed and popped once | LC 739, 84 |
| 6 | **Smallest Van**: binary search on the answer | Find the smallest van that finishes in D days; each trial costs a day | Try sizes 1, 2, 3 → season ends first | trials ≤ log2(range) | LC 875, 1011 |
| 7 | **Box in Box**: tree DFS | Get weights of nested boxes | Re-open inner boxes for each outer box → tape runs out | each box opened once | LC 543, 236 |
| 8★ | **Rush Dock**: heap (7) | Parcels with deadlines keep arriving → send the most urgent | Scan all pending → backlog grows faster than it clears | 0 late at n=10,000 | Top-k, scheduling; LC 23, 295, 621 |
| 9 | **Spill**: multi-source BFS (7) | Water spreads from several leaks → time to reach each room | One search per leak → rooms flood before the plan is ready | each cell visited once | LC 200, 994 |
| 10 | **Build Order**: topological sort (9) | Machines need other machines first | Loop until nothing changes → builder idles; a cycle hangs forever | edges read once; cycle reported | LC 207, 210 |
| 11 | **Toll Roads**: Dijkstra (8,9) | Cheapest route with tolls | BFS by hop count → fuel bill is higher | optimal cost within op limit | LC 743, 787 |
| 12 | **Load the Van**: DP (7) | Best value under a weight limit | Greedy → half-empty van; full recursion → same sub-plan is redrawn again and again | optimal value; each state solved once | LC 322, 416 |
| 13 | **Permit Puzzle**: backtracking (7) | Place crates under safety rules | Build full layouts then check → counter explodes | layouts tried under limit | LC 39, 79 |

### Chapter 2: The Branch Office (backend)

| # | Level, concept | Situation → what the player writes | Naive way → visible failure | Win metric | Interview type; transfer check |
|---|---|---|---|---|---|
| 14★ | **Hot Counter**: LRU cache (1) | The far warehouse is slow; the counter holds 1,000 items → get/put with eviction | No cache → every customer waits; never evict → counter full | hit rate, p95 wait | "Design an LRU cache"; LC 146, 460. Variation: requests loop over 1,001 keys |
| 15★ | **The Ledger**: SQL index (6) | Find one customer's orders in a growing table → SQL plus index | Full scan → clerk turns every page, slower daily | rows/steps per query | "Why is this query slow?"; real EXPLAIN |
| 16 | **Too Many Ledgers**: composite index, write cost (15) | Two filters and heavy writes → choose the fewest indexes | Index everything → writes crawl; wrong column order → still slow | read + write cost together | Indexing deep dive; LC 1757 as SQL warm-up |
| 17 | **Hundred Trips**: N+1, batching, pagination (15) | List 100 orders with customer names | One trip per name → courier runs 101 times | network trips | API design; LC 175 (join) |
| 18 | **Last Slot**: transactions (15) | Two clerks sell the last slot | Read, then write → two customers hold one slot | oversold = 0, throughput kept | Ticket booking; two real psql sessions |
| 19 | **Night Shift**: job queue (8) | Slow label jobs, workers crash → enqueue, ack, visibility timeout | Remove before finishing → crash loses the parcel | lost jobs = 0 | Job scheduler; LC 1188 |
| 20★ | **Double Charge**: idempotency (1,19) | Payment reply is lost, client retries → key + stored result | Charge again → customer balance drops twice; checking and saving separately → concurrent copies slip through | duplicate charges = 0, lost charges = 0 | Payment system; unique constraint in real SQL |
| 21★ | **Retry Storm**: backoff + jitter (20) | A branch returns after an outage → retry policy | Retry now, or all at 2, 4, 8 → waves flatten it again | extra calls, recovery time | "A dependency is down, now what?"; real client with a fake flaky server |
| 22 | **Fair Gate**: rate limiter (3) | One client floods the gate → token bucket | Fixed window → double burst at the window edge | good clients served; limit never broken | Rate limiter; LC 359, 362 |

### Chapter 3: The City Network (system design)

| # | Level, concept | Situation → what the player designs | Naive way → visible failure | Win metric | Interview type; transfer check |
|---|---|---|---|---|---|
| 23 | **Full Dock**: backpressure, load shedding (19,21,22) | Demand is above capacity | Unlimited queue → every parcel is delivered after the customer has left | useful deliveries per minute | Flash sale; graph useful work vs load |
| 24 | **Many Counters**: load balancing (23) | Counters differ in speed | Round robin → slow counter grows a queue | p99 wait | LC 1882 |
| 25 | **Split Ledger**: sharding, hot key (15,16) | One ledger is full → choose shard key | Shard by date → today's shard burns, others sleep | max/average load; shards per query | Design a feed or chat; LC 355 |
| 26 | **New Shelf**: consistent hashing (14,25) | Add a cache node while live | hash % N → most keys move, warehouse floods | % of keys moved | Distributed cache; write a ring in real Python |
| 27 | **Copy Desk**: replication, quorum (18) | Read copies in other districts | Read any copy → customer cannot see their own order | stale reads, latency | Read-your-writes; pick R/W for new needs |
| 28 | **Cut Cable**: partition, leader election (27) | Network splits → vote and term rules | Both sides lead → two truths after healing | conflicting writes = 0; minority refuses | Explain the CAP trade-off aloud |
| 29 | **Blind Shift**: observability (23,24) | Something is slow; only a few probes allowed | Average looks fine, customers shout | time to root cause, probes used | Debugging round; p99 from a real log |
| 30 | **Festival Day**: capstone (all) | Flash sale under a budget | Any one weak link breaks the day | served, oversold, duplicates, cost | 45-minute mock design |

Best first six: **1, 8, 14, 15, 20, 21**. They cover all three skills and need only one screen, one courier and a few machines. Trees and graphs matter more for interviews than 20 and 21, but each needs new visuals; add 7, 9 and 10 next.

### Numbers I ran for other levels [RUN]

| Level | Test | Result |
|---|---|---|
| 14 | 100,000 skewed (Zipf-like) requests, 10,000 keys, cache 1,000 | hits: FIFO 63.0%, LRU 67.3% |
| 14 | loop over 1,001 keys, cache 1,000 | LRU hits **0%**. Great "unseen variation" |
| 15 | SQLite 3.50.4 VM steps, find one row | scan: 310 / 30,010 / 300,010 at 100 / 10,000 / 100,000 rows. Index: 16 every time |
| 16 | same table, one insert | 14 steps without the index, 20 with one |
| 21 | 1,000 clients, server handles 100 per tick (simple model) | retry now: 5,500 calls. Backoff, no jitter: 5,500 calls, done at tick 319. Full jitter: 3,011 calls, tick 31 |
| 26 | 100,000 keys, 4 → 5 nodes | hash % N moves 80.1%; ring with 100 virtual nodes 21.1% |
| 26 | 5 nodes, busiest vs average | 1 virtual node: 2.32x; 100: 1.12x |

In level 21, "retry now" finished at tick 10 because my model server never crashes. The real level must make overload reduce capacity, or the naive answer wins. Google describes a service that is healthy at 10,000 QPS, crashes at 11,000, and may need load cut to about 1,000 to recover [S15].

**Useful finding:** level 15 can run real SQLite and charge game time per VM step, using Python's `set_progress_handler` [S28]. `EXPLAIN QUERY PLAN` shows SCAN or SEARCH [S29]. Real SQL, honest cost, no fake database.

## 5. Full spec: level 8, "Rush Dock"

**Story.** Half the parcels are on the dock at opening. The rest arrive one at a time. Each has a deadline. Send them all, none late.

**API**

| Call | Does | Ticks |
|---|---|---|
| `dock.open()` | True while parcels remain | 0 |
| `dock.arrivals()` | list of newly arrived parcels | 1 + number returned |
| `dock.dispatch(p)` | send a parcel | 50 |
| `dock.wait()` | sleep until the next arrival | time passes |
| `p < q` | is p due earlier? | 1 |
| `L()` list: read, write, `append`, `pop()` | | 1 each |
| `insert(i, x)` | shifts later items | 1 + shifted/32, rounded up |

Loops, arithmetic and `len` are free here to keep the lesson clear. No built-in heap yet; it unlocks after the player writes one.

**Data (n parcels, h = n/2).** Opening parcels: deadlines `200*(k+1) + 20*h`, shuffled. Later parcels: arrive at `20*h + 400*(k+1)`, deadline = arrival + random 800 to 8,000. Seeds 7, 8, 9.

**Starting code** (sends in arrival order)

```python
def run(dock):
    pend = L()
    head = 0
    while dock.open():
        for p in dock.arrivals():
            pend.append(p)
        if head == len(pend):
            dock.wait()
            continue
        dock.dispatch(pend[head])
        head += 1
```

**Bad solution: scan for the most urgent**

```python
def run(dock):
    pend = L()
    while dock.open():
        for p in dock.arrivals():
            pend.append(p)
        if len(pend) == 0:
            dock.wait()
            continue
        best = 0
        bp = pend[0]
        for i in range(1, len(pend)):
            p = pend[i]
            if p < bp:
                best = i
                bp = p
        last = pend.pop()
        if best < len(pend):
            pend[best] = last
        dock.dispatch(bp)
```

**Good solution: binary heap**

```python
def push(h, p):
    h.append(p)
    i = len(h) - 1
    while i > 0:
        up = (i - 1) // 2
        q = h[up]
        if not p < q:
            break
        h[i] = q
        i = up
    h[i] = p

def pop(h):
    top = h[0]
    p = h.pop()
    n = len(h)
    if n == 0:
        return top
    i = 0
    while 2*i + 1 < n:
        c = 2*i + 1
        q = h[c]
        if c + 1 < n:
            r = h[c + 1]
            if r < q:
                c += 1
                q = r
        if not q < p:
            break
        h[i] = q
        i = c
    h[i] = p
    return top

def run(dock):
    pend = L()
    while dock.open():
        for p in dock.arrivals():
            push(pend, p)
        if len(pend) == 0:
            dock.wait()
            continue
        dock.dispatch(pop(pend))
```

**Real results [RUN], seed 7.** Ops exclude dispatch time.

| n | Solution | Ops | Ops/parcel | Finish tick | Late |
|---|---|---|---|---|---|
| 16 | arrival order | 72 | 4.5 | 3,414 | 0 |
| 16 | scan | 148 | 9.2 | 3,415 | 0 |
| 16 | heap | 182 | 11.4 | 3,416 | 0 |
| 100 | arrival order | 446 | 4.5 | 21,054 | 4 |
| 100 | scan | 3,696 | 37.0 | 21,055 | 0 |
| 100 | heap | 1,986 | 19.9 | 21,056 | 0 |
| 1,000 | arrival order | 4,452 | 4.5 | 210,054 | 71 |
| 1,000 | scan | 915,025 | 915.0 | 965,025 | **990** |
| 1,000 | sorted list + binary insert | 15,284 | 15.3 | 210,054 | 5 |
| 1,000 | heap | 32,753 | 32.8 | 210,056 | **0** |
| 10,000 | arrival order | 44,509 | 4.5 | 2,100,054 | 757 |
| 10,000 | scan | 99,181,252 | 9,918.1 | 99,681,252 | **9,991** |
| 10,000 | sorted list + binary insert | 427,442 | 42.7 | 2,100,054 | 3,525 |
| 10,000 | heap | 480,076 | 48.0 | 2,100,056 | **0** |

Seeds 8 and 9 agree: heap always 0 late (scan at 10,000 was run on seed 7 only).

Why this level is good:
- At n=16 the scan **beats** the heap. That is true in real life too.
- At n=1,000 the scan falls behind and never recovers. The player sees the dock fill up.
- The sorted list uses fewer total ops than the heap but is still late, because its slow intake delays urgent work. Total work and latency are different things.

**Stars.** 1: all sent, n=100. 2: 0 late, n=1,000. 3: 0 late, n=10,000.
**Transfer.** (a) New rule: parcels can be cancelled. (b) Rebuild from blank after 3 and 10 days. (c) Same task with real `heapq`. (d) LC 23, 295. (e) Say aloud when a scan is the better choice.

## 6. Honest numbers

| Operation | Published figure | Ticks (1 tick = 100 ns) | Source |
|---|---|---|---|
| Main memory reference | 100 ns | 1 | S30 |
| SSD random read, 4 KB | 150 µs (older) or 16 µs (newer estimate) | 1,500 or 160 | S30, S31 |
| 1 MB sequential from memory | 250 µs | 2,500 | S30 |
| 1 MB sequential from SSD | 1 ms | 10,000 | S30 |
| Round trip in one data centre | 500 µs | 5,000 | S30, S31 |
| Disk seek | 10 ms | 100,000 | S30 |
| California to Netherlands and back | 150 ms | 1,500,000 | S30, S31 |
| Cache hit vs typical DB query | about 1 ms vs 20-50 ms | 10,000 vs 200,000-500,000 | S5 |
| PostgreSQL sequential vs random page | 1.0 vs 4.0 (planner units) | use as a ratio | S32 |
| PostgreSQL, 10,000 rows, filtered scan vs one-row index lookup | cost 470 vs 8.30 (about 57x) | use as a ratio | S33 |

Most hardware figures date from about 2012. Use them as orders of magnitude and keep them in one config file.

**Scaling rules [IDEA]**
1. Never squash ratios secretly. Change the **zoom** instead: the Shed uses 1 tick = 100 ns, the Office 1 tick = 1 µs, the City 1 tick = 1 ms. Show the unit on screen.
2. Work under one tick at the current zoom is free. That itself teaches "ignore CPU when the network dominates".
3. Animate slow, compute exact. Fast-forward long waits, but keep the counter true.
4. Charge library calls their real shape: `pop(0)` and `insert(0, x)` on a list are O(n); deque ends are O(1) [S34]; `heapify` is linear [S35].
5. Bulk shifts are cheaper than player steps. Real CPython on this laptop [RUN], µs per "remove earliest + add one":

| pending | min-scan | `bisect.insort` | `heapq` |
|---|---|---|---|
| 1,000 | 23.03 | **0.30** | 0.55 |
| 10,000 | 197.52 | 2.59 | **0.53** |
| 100,000 | 1,788.58 | 37.34 | **1.62** |

So a sorted list really wins at 1,000. Charging 1 tick per shifted item would teach a lie; I use 1 per 32 (a rough guess, tune later).

## 7. Topics that do not make good mechanics

| Topic | Why | Do this instead |
|---|---|---|
| Big-O definitions, CAP as a label | Becomes a quiz | Show op curves; ask after the level |
| REST naming, status codes, auth/JWT | Mostly convention; no natural failure over time | Short real FastAPI side task |
| SQL syntax drills, normal forms | Little visible cost | Real SQLite/LeetCode SQL practice |
| Full Raft or Paxos | Too large for one level | Level 28 covers votes and terms; read the paper |
| Isolation levels as a table | Memory work | Level 18 for one anomaly; others in real PostgreSQL |
| Bit tricks, maths, geometry | Weak link to the world | LeetCode only |
| Tries, segment trees | Good but narrow | Optional later levels |
| Greedy proofs | Game shows a failure, not a proof | Counter-example hunt, explain aloud |
| SQL vs NoSQL, microservices vs monolith | Depends on opinion and context | Written design review |
| Requirements and communication | A game cannot judge speech well | Timed mock: requirements ~5 min, API ~5, high-level design ~10-15, deep dives ~10 [S36] |

## 8. Proving the player learned

Evidence: after one week, students who were tested repeatedly remembered 61% of a passage; those who only restudied, 40% [S37]. In a trial with 787 maths students, mixed practice scored 61% against 38% for blocked practice on a surprise test a month later [S38]. Neither study was about programming.

A topic turns "gold" only after all five [IDEA]:

| Check | When | Pass rule |
|---|---|---|
| 1. Unseen variation (hidden data, one rule changed) | same day | ≤ 2 runs, no hints |
| 2. Blank rebuild; level name hidden so the player must choose the pattern | day 3 and day 10 | works within 20 minutes |
| 3. Real Python or SQL, outside the game | same week | passes pytest or shows SEARCH in the plan |
| 4. One linked LeetCode problem not seen before | same week | medium in ≤ 30 minutes, logged honestly |
| 5. Explain aloud for 2 minutes: choice, cost, when it is wrong | day 10 | recorded; checked against 4 fixed points |

Failing check 2 brings the topic back sooner. Mix old topics into new levels. Track LeetCode success **without** the game too; if it does not rise after 6 weeks, the game is fun but not teaching.

## 9. Not verified

- NeetCode's own roadmap page did not load as text; the order comes from S4.
- No trustworthy figure for how often companies ask each pattern.
- LeetCode's site blocked my check. I matched the listed numbers to titles in public repositories, not on LeetCode; some may be Premium only.
- I did not read *Designing Data-Intensive Applications* itself.
- S37, S38 and S20 were read as search summaries, not full papers. A 2026 University of Chicago paper reportedly found no gain from mixed practice on end-of-year tests, so treat S38 with care.
- Tick prices, star limits, time limits and "fun" are untested guesses. Only the runs marked [RUN] are measured, and the retry test is a very simple model.

## Sources

- S1 NeetCode site data: https://raw.githubusercontent.com/neetcode-gh/leetcode/main/.problemSiteData.json
- S2 https://www.techinterviewhandbook.org/algorithms/study-cheatsheet/
- S3 https://dev.to/codeintuition/i-mapped-450-faang-problems-amazon-google-and-meta-dont-test-the-same-dsa-patterns-38df
- S4 https://www.finalroundai.com/blog/neetcode-150
- S5 https://www.hellointerview.com/learn/system-design/in-a-hurry/core-concepts
- S6 https://www.hellointerview.com/learn/system-design/problem-breakdowns/overview
- S7 RFC 9110, 9.2.2: https://www.rfc-editor.org/rfc/rfc9110.html
- S8 https://www.postgresql.org/docs/current/indexes-intro.html
- S9 https://www.postgresql.org/docs/current/indexes-multicolumn.html
- S10 https://www.postgresql.org/docs/current/transaction-iso.html
- S11 https://redis.io/docs/latest/develop/reference/eviction/
- S12 https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/standard-queues-at-least-once-delivery.html
- S13 https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html
- S14 https://docs.stripe.com/api/idempotent_requests
- S15 https://sre.google/sre-book/addressing-cascading-failures/
- S16 https://sre.google/sre-book/handling-overload/
- S17 https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/ (see also https://builder.aws.com/content/3EumjoZascWd1oZiEgL8ORlv3qE/timeouts-retries-and-backoff-with-jitter)
- S18 https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html
- S19 https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/
- S20 Mitzenmacher thesis: https://www.eecs.harvard.edu/~michaelm/postscripts/mythesis.pdf
- S21 Dynamo paper: https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf
- S22 https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-partition-key-design.html
- S23 https://www.postgresql.org/docs/current/warm-standby.html
- S24 https://raft.github.io/
- S25 https://martin.kleppmann.com/2015/05/11/please-stop-calling-databases-cp-or-ap.html
- S26 https://sre.google/sre-book/monitoring-distributed-systems/
- S27 https://dataintensive.net/
- S28 https://docs.python.org/3/library/sqlite3.html
- S29 https://sqlite.org/eqp.html
- S30 https://gist.github.com/jboner/2841832
- S31 https://colin-scott.github.io/personal_website/research/interactive_latency.html (values read from the page script)
- S32 https://www.postgresql.org/docs/current/runtime-config-query.html
- S33 https://www.postgresql.org/docs/current/using-explain.html
- S34 https://docs.python.org/3/library/collections.html
- S35 https://docs.python.org/3/library/heapq.html
- S36 https://www.hellointerview.com/learn/system-design/in-a-hurry/delivery
- S37 https://source.washu.edu/2006/03/repeated-testtaking-better-for-retention-than-repeated-studying/
- S38 https://ies.ed.gov/use-work/awards/efficacy-study-interleaved-mathematics-practice
