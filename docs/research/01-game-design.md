# 01 Game design research

Researched 27 Dec 2026. "The reference game" means The Farmer Was Replaced.
Links like [S1] point to the source list at the end. Lines marked **Inference** are my own reasoning, not sourced fact.

## Short answer

- Build **Night Post** (working title): you run a courier network by writing code, and it grows from one sorting desk to a whole region.
- One rule carries every topic: **the world grows until yesterday's correct code is too slow, too big or too fragile.**
- Biggest risk: later topics (servers, cloud, AI inference) turn into configuration screens with nothing fun to watch.
- Cheapest test: a one-weekend grey-box prototype of one desk under growing load (section 8).

## 1. How the reference game works

**Core loop.** Write code, a drone farms, resources buy unlocks, and unlocks give new crops and new language features. It has one continuous world, not levels [S1].

**Language.** Python-like but not exactly Python. Files are `.py` and can be edited in VS Code [S1]. Differences I could confirm:

- Assigning to a global inside a function silently makes a local variable, and `global` is not supported [S2].
- Variables, functions and imports are unlocks you buy [S3]. Since Dec 2025 a setting opens all language features from the start, because some players hated the lock [S4].

**Time cost.** This is the clever part. Code has a price, measured in ticks:

| Operation | Ticks [S5] |
|---|---|
| Move, or another successful drone action | 200 |
| Failed move or harvest; reading a sensor | 1 |
| Arithmetic, list index, `if` | 1 (plus condition for `if`) |
| Variable read or write, calling a named function | 0 |
| `in` on a list | up to 1 + length |
| `list.insert` | 1 + number of items after it |

- Base speed is 400 ticks per second, and each speed upgrade makes it 1.5x faster [S6].
- So Big-O is something you feel, not something you are told (**Inference**).
- In Dec 2024 the developer made function calls and variables free, because the old costs pushed players to write uglier code [S7]. **Lesson: price only what you want players to think about.**

**Challenges and the idea each one forces.** Rules are sourced. The CS label is my **Inference**.

| Crop | Rule | CS idea |
|---|---|---|
| Pumpkin | Full squares merge into a bigger yield; 20% of pumpkins die [S8] | Tracking state, retrying only failures |
| Sunflower | 8x power for picking the one with most petals, if at least 10 exist [S9] | Max, buckets, priority queue |
| Polyculture | Each plant asks for a random companion within 3 moves [S10] | Hash map, constraints |
| Cactus | Sort a grid using neighbour swaps; harvesting n together pays n² [S11] | Sorting with limited moves |
| Maze | Find treasure; it can move up to 300 times, and loops can appear [S12] | Graph search, reusing a map |
| Dinosaur | Snake-like tail; pays length² [S13] | Full-coverage path (Hamiltonian cycle) |
| Megafarm | Several drones, no shared memory, order-dependent races [S14] | Parallelism, race conditions |

Squared payouts are a quiet trick. A half-solution still pays, but a full one pays hugely more (**Inference**).

**Unlock order.** I could not find a sourced tree with exact links and costs. The first loop unlock costs 5 hay [S15]. The achievement figures below suggest this rough order: loops, expand, bushes, carrots, trees, pumpkins, sunflowers, cactus and mazes, many drones, dinosaurs.

**Leaderboards.** Runs start from fixed conditions, cover at least 2 simulated hours, and are averaged. There is a full-reset race, one board per resource, and single-drone boards on an 8x8 farm [S16].

**Version 1.0 (10 Oct 2025).** Added multiple drones, a reworked and more exponential unlock tree, 50+ achievements, new sound, `can_move()` and tile tooltips. Old upgrades were partly reset [S17].

**After 1.0.** On 2 Nov 2026 a mining DLC and a mobile version launched, with a documentation rewrite that added runnable examples [S18]. A patch that month closed leaderboard exploits [S19].

## 2. Why it hooks people, and where they leave

Rating: 95% of 4,765 English reviews are positive [S1].

**Praise**

- Learning without it feeling like study, including from people with no coding background [S20].
- A CS teacher liked how concepts build on each other; a professional developer said it brought back their love of coding [S20].
- Watching a working loop run has an idle-game pull [S21].

**Complaints**

| Complaint | Source |
|---|---|
| Help stops suddenly; tasks 4 and 5 felt impossible without outside research | [S22] |
| Too fast for true beginners (one stuck at the first loop) | [S22] |
| 36-hour player: most of it was idle waiting | [S22] |
| Mid-game gives little reason to optimise | [S22] |
| Clumsy editor, silent errors, lost code | [S22] |
| Good docs in places, lacking in others | [S21] |

This is a small sample: ten top negative reviews, ten top positive ones, one press review and two forum threads.

**Where players stop.** Share of players with each achievement [S23]; the last row is from Steam's public data feed [S43]:

| Milestone | % |
|---|---|
| Ran first code | 89.8 |
| Expanded farm | 83.5 |
| Planted carrots | 62.3 |
| Planted a tree | 42.4 |
| Planted a pumpkin | 35.9 |
| Planted a sunflower | 20.6 |
| Planted a cactus / made a maze | 14.9 / 12.9 |
| Used several drones | 8.8 |
| Unlocked everything | 1.5 |

Caution: achievements arrived with 1.0, so earlier players may be missing. Still, the shape matters. **Inference:** the best CS puzzles sit where only about one player in seven ever goes. Our first real algorithm must arrive in the first hour.

## 3. Lessons from related games

| Game | Verified point | What we take |
|---|---|---|
| SpaceChem | Open-ended puzzles were its biggest success. Histograms over three competing metrics drove replay. Difficulty was "oppressive" in the author's view, and about 2% finished because story sat behind hard puzzles [S24] | Many valid answers, competing metrics, optional hard content |
| Zachtronics later | Barth prefers histograms to global leaderboards, where top players copy one solution [S25] | Show the spread, not a top 100 |
| Factorio | Many new players left before they "got it". A costly new intro was dropped as it did not match the main game. Each new concept uses up limited attention [S26] | The tutorial must be the real game, one idea at a time |
| Screeps | Players say it is poor for learning to code from zero; language, API and game together is too much [S27] | Do not teach three things at once |
| Bitburner | Complaints: weak docs, reliance on outside guides, repeated resets that feel like grind [S28]. 51% reach the second script API, 19% make a first reset [S29] | No resets as padding |
| Human Resource Machine | Some reviewers wanted more guidance [S30] | Teach, then test |
| 7 Billion Humans | Complaints: undocumented execution rules, awkward editing, random events breaking working solutions [S31] | Explain the execution model; use fixed seeds |
| Turing Complete | A key tool (Karnaugh maps) is mentioned after the levels that needed it; levels cannot be skipped [S32] | Give the tool when the pain appears; allow side routes |
| while True: learn() | Complaints: machine learning is only a theme over sorting puzzles [S33] | **Our main warning**, see section 4 |

## 4. What makes learning stick

| Finding | Evidence | Design rule |
|---|---|---|
| Games help a bit; not magic | Meta-analysis: learning d = 0.29, retention d = 0.36. No significant motivation gain. Better with other teaching and several sessions [S34] | Pair play with short notes and outside practice |
| Structure beats a sandbox | 60 novices: a debugging game matched a Codecademy course in half the time. A free-form creator gave no measurable gain. Best median score was still only 50% [S35] | A guided path first, a sandbox later |
| The skill must be the mechanic | Pre-registered study, n = 210: learning was higher when the task itself needed the content. The cause was attention, not motivation [S36] | Players learn only what the task makes them look at |
| Struggle first, then explain | 53 studies: problem-solving before teaching, g = 0.36 [S37] | Let them hit the wall, then name the idea |
| Mixing problem types helps | 59 studies: g = 0.42 overall, 0.34 for maths [S38] | Do not label which technique a job needs |
| Spacing helps | The best gap grows with how long you want to remember [S39] | Bring ideas back later in a new form |
| Retrieval helps, with limits | One maths review found only g = 0.18, not robust [S40] | Recall by building, not trivia questions |
| Feeling is misleading | Students in active classes learned more but felt they learned less [S41] | Warn players, and show proof of progress |
| Hints get abused | Tutoring studies record students clicking through to the answer [S42] | Hints cost effort, not only a click |

**"Chocolate-covered broccoli"** means a quiz with a game wrapped round it. In one well-known comparison, a maths game with division inside the combat beat the same game with division tests between levels, for the same time played (reported in [S36]).

**Inference, and important:** transfer from game code to a real job is not proven by any of this. So the game should use real terms and real Python behaviour, and measure transfer outside itself.

## 5. Three original concepts

### A. Night Post

You inherit a dead courier office in a dark valley and write the code that runs it. Letters glow, so load is something you see: a bright river, a jam, a dark village nobody reached.

- **Loop:** letters arrive, your code sorts, routes and stores them, stamps are earned, a new village connects, load grows, and your code strains.
- **Could fail because:** late infrastructure becomes forms and settings, not play.
- **Cheapest test:** one desk, three load steps, coloured dots. Do players rewrite working code without being told?

### B. Deepwell

An undersea base kept alive by control programs: oxygen, heat, pumps, doors.

- **Loop:** read sensors, act, survive faults, add modules.
- **Could fail because:** constant danger punishes experiments, and learners need cheap failure. DSA also fits badly.
- **Cheapest test:** a text-only oxygen loop with random faults. Do players feel curious or nagged?

### C. The Endless Archive

A library where new books never stop arriving. You write the robots that shelve, index, find and answer questions.

- **Loop:** shelve, index, answer visitors, open a new wing.
- **Could fail because:** lookups are hard to watch. Good search looks like nothing happening.
- **Cheapest test:** animate linear search against an index, with no text. Do watchers find it satisfying?

### First 10 minutes

| Min | A. Night Post | B. Deepwell | C. Endless Archive |
|---|---|---|---|
| 0-1 | One letter on a dark desk. Run a given line; a window lights up | Alarm; run a line to open a valve | One book; run a line to shelve it |
| 1-3 | Ten letters. Write a loop | Loop to hold oxygen steady | Loop over a cart of books |
| 3-5 | Two villages. Add an `if` | Two rooms, one pump: choose | Visitor asks for a book; scan the shelves |
| 5-7 | Buy a second desk; 100 letters flow alone. First "it works" moment | Buy a heater; two loops interact | More shelves; the scan slows visibly |
| 7-9 | 40 villages. Checking a list one by one makes a visible jam | Sensor lies once | Visitors queue and leave |
| 9-10 | Try a lookup table; the jam clears in seconds. The game names it: hash map | Add a retry; the base settles | Build an index; the queue vanishes |

### How one world carries every topic

| Topic | A. Night Post | B. Deepwell | C. Endless Archive |
|---|---|---|---|
| DSA | Sorting, address lookup, routes, urgent mail | Weak: scheduling, pipe graphs | Search, trees, indexes |
| Backend | Parcel records, double delivery, failed handovers | Sensor logs, commands | Catalogue, loans, transactions |
| System design | Queues, caches, splitting regions, replicas | Redundancy, isolation | Splitting and copying wings |
| AI inference | Letters needing translation: batching, memory, speed against quality | Fault prediction | Question answering over books |
| Cloud and DevOps | Opening offices, staged rollouts, storms, budgets | Strong: health checks, rollback | Weak: opening wings |

### Scores (my judgement, 1 to 5)

| Criterion | Weight | A | B | C |
|---|---|---|---|---|
| Fun to watch | 3 | 5 | 4 | 2 |
| Covers all topics honestly | 3 | 5 | 3 | 4 |
| Skill is the mechanic | 3 | 5 | 4 | 4 |
| Early hook | 2 | 4 | 4 | 3 |
| Cheap for a solo dev | 2 | 4 | 3 | 4 |
| Safe to experiment | 1 | 4 | 2 | 5 |
| **Total (max 70)** | | **65** | **49** | **49** |

**Recommended: A.** A letter is already a request. It has an address, a size, a deadline and a cost if lost, so the metaphor stretches less than the others.

## 6. Design of Night Post

### Progression

| Act | World | What breaks | What you learn |
|---|---|---|---|
| 1. The desk | One office | Slow code | Arrays, hash maps, sorting, heaps |
| 2. The valley | Roads and villages | Bad routes, wasted trips | Graphs, dynamic programming, greedy |
| 3. The ledger | Records and customers | Lost or duplicate parcels | Storage, indexes, transactions, idempotency |
| 4. The region | Many offices | Jams, dead offices | Queues, caches, sharding, replication |
| 5. The translators | Foreign mail | Slow, costly model work | Batching, KV cache, quantisation, routing |
| 6. The storm season | Everything at once | Bad releases, outages, bills | Deploys, monitoring, autoscaling, recovery |

- Acts overlap. Old offices keep running and keep needing care.
- Unlock **capabilities**, not basic syntax. Section 1 shows why locking syntax annoys people.
- From Act 4 on, let the metaphor thin. Show the real name, a real log and a real config beside the picture.
- Build Act 1 alone first. Six acts is a direction, not a first release.

### Rewards and feedback

- Three competing scores per district: **speed, cost, reliability**. No solution wins all three.
- Every failure is a replay. Scrub back and click the letter that got lost.
- A heat view shows which line of code spent the time.
- Growth is the main reward: more light on the map. Avoid daily streaks and random loot.
- A partial solution always earns something. A better one earns far more.

### Difficulty and hints

Order for every new idea: **wall, attempt, name, reuse, return.**

1. *Wall:* load rises and working code jams.
2. *Attempt:* the player tries something. Failing is free.
3. *Name:* only then a short card gives the real term and when it is used at work.
4. *Reuse:* a nearby job needs it in a different shape.
5. *Return:* days later, an unlabelled job needs it again, with no card open.

Hint ladder, each step opening after a real attempt:

1. Point at the symptom ("this desk checks every village").
2. Ask a question ("what could you remember?").
3. Show the idea in a different setting.
4. Show a worked solution. The job then returns later in changed form, so reading is not the end.

Always keep two or three jobs open, so one hard wall never stops the game.

### Replay and optimisation

- Fixed seeds, so the same code gives the same result. Then hidden seeds, so solutions must be general.
- **Fast-forward from day one.** Run hours of world time in seconds. This answers the idle-waiting complaint.
- Histograms, not a global ranking. For a solo launch, compare with your own past runs and a few reference solutions.
- "Ten times load" button: replay any old district at 10x and see what breaks.
- A before-and-after diff of your old code. This is the honest proof of progress.

### Check that learning is real

Before each act and two weeks after it, solve three ordinary problems outside the game, with no hints. If scores do not rise, that act is broken, however fun it is.

## 7. Anti-patterns to avoid

| Avoid | Why |
|---|---|
| Quizzes between levels | The skill is not the mechanic |
| Topic as costume | The main complaint about while True: learn() |
| Waiting as content | Idle time, no thinking |
| Prices that reward ugly code | The reference game had to undo this |
| Almost-Python | Teaches wrong habits |
| Story behind hard puzzles | About 2% finished SpaceChem |
| Silent errors and lost code | Kills trust fast |
| AI that writes the player's solution | Removes the struggle that teaches |
| All topics at launch | Six thin games instead of one good one |

## 8. Biggest risk and the first test

**Risk.** Acts 1 and 2 are naturally fun: things move and code decides where. Acts 4 to 6 are mostly settings and waiting in real life. If they become forms, this is two games glued together.

**Rule to prevent it.** Every infrastructure idea must be (1) decided by player-written code, (2) visible on the map, and (3) able to fail in an interesting way. If it cannot meet all three, put it in a companion exercise.

| Test | Build | Pass mark |
|---|---|---|
| 1. Hook (a weekend) | One desk, plain dots, load rising from 10 to 10,000 letters | 3 of 5 testers rewrite working code unprompted and ask for more |
| 2. Late game (a second weekend, **before** building Act 1 fully) | Two offices and a queue. One office dies. Player writes the retry rule | Testers can explain why letters were delivered twice |
| 3. Learning | Hash-map problem before, and two weeks after | Clear improvement without hints |

Do test 2 early. It checks the risky half while changing direction is still cheap.

## 9. What I could not verify

- The exact unlock tree, with links and costs, in the current version.
- What players say in reviews beyond the most helpful ones. No Reddit or Discord was read.
- How many hours pass before players quit. Achievements show where, not when or why.
- Any study showing that this game, or similar commercial ones, improves job or interview skill.
- Meta-analysis figures in [S34], [S37], [S38], [S39] and the finding in [S41] come from abstracts or search summaries, not full papers. [S42] also comes from a search summary.
- Wiki numbers are community-written. I did not play the game.
- "Night Post", "Deepwell" and "The Endless Archive" are working titles. No name or trademark check was done.

## Sources

- S1: <https://store.steampowered.com/app/2060160/The_Farmer_Was_Replaced/>
- S2: <https://thefarmerwasreplaced.wiki.gg/wiki/Name_Scopes>
- S3: <https://thefarmerwasreplaced.wiki.gg/wiki/Unlocks>
- S4: <https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1818118366173343>
- S5: <https://thefarmerwasreplaced.wiki.gg/wiki/Operation_Costs>
- S6: <https://thefarmerwasreplaced.wiki.gg/wiki/Execution_Details>
- S7: <https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1785774543525828>
- S8: <https://thefarmerwasreplaced.wiki.gg/wiki/Pumpkins>
- S9: <https://thefarmerwasreplaced.wiki.gg/wiki/Sunflowers>
- S10: <https://thefarmerwasreplaced.wiki.gg/wiki/Polyculture>
- S11: <https://thefarmerwasreplaced.wiki.gg/wiki/Cactus>
- S12: <https://thefarmerwasreplaced.wiki.gg/wiki/Mazes>
- S13: <https://thefarmerwasreplaced.wiki.gg/wiki/Dinosaurs>
- S14: <https://thefarmerwasreplaced.wiki.gg/wiki/Megafarm>
- S15: <https://thefarmerwasreplaced.wiki.gg/wiki/Auto_Unlocks>
- S16: <https://thefarmerwasreplaced.wiki.gg/wiki/Leaderboard>
- S17: <https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1813041031241391>
- S18: <https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302248386>
- S19: <https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702694493>
- S20: <https://steamcommunity.com/app/2060160/reviews/?browsefilter=toprated&filterLanguage=english>
- S21: <https://www.gamingonlinux.com/2025/10/the-farmer-was-replaced-is-a-satisfying-way-to-learn-a-little-programming-with-automation/page=1/>
- S22: <https://steamcommunity.com/app/2060160/negativereviews/?browsefilter=toprated&filterLanguage=english>
- S23: <https://steamcommunity.com/stats/2060160/achievements>
- S24: <https://gamedeveloper.com/design/postmortem-zachtronics-industries-i-spacechem-i->
- S25: <https://softwareengineeringdaily.com/wp-content/uploads/2025/12/SED1884-Zachtronics.txt>
- S26: <https://cf-www.factorio.com/blog/post/fff-342>
- S27: <https://screeps.com/forum/topic/2673/help-me-decide-to-buy-this-game-answering-me-these-negative-steam-reviews/10>
- S28: <https://steamcommunity.com/app/1812820/negativereviews/?browsefilter=toprated&filterLanguage=english>
- S29: <https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=1812820>
- S30: <https://steamcommunity.com/app/375820/reviews/?browsefilter=toprated&filterLanguage=english>
- S31: <https://steamcommunity.com/app/792100/negativereviews/?browsefilter=toprated&filterLanguage=english>
- S32: <https://steamcommunity.com/app/1444480/negativereviews/?browsefilter=toprated&filterLanguage=english>
- S33: <https://steamcommunity.com/app/619150/negativereviews/?browsefilter=toprated&filterLanguage=english>
- S34: <https://research-portal.uu.nl/en/publications/a-meta-analysis-of-the-cognitive-and-motivational-effects-of-seri/>
- S35: <https://faculty.washington.edu/ajko/papers/Lee2015EvaluatingGidget.pdf>
- S36: <https://eprints.whiterose.ac.uk/189921/1/LearningByDoingCuttingAndIacovides090822.pdf>
- S37: <https://ouci.dntb.gov.ua/works/4KnMgZq7>
- S38: <https://pubmed.ncbi.nlm.nih.gov/31556629/>
- S39: <https://pubmed.ncbi.nlm.nih.gov/16719566/>
- S40: <https://eric.ed.gov/?id=EJ1478558>
- S41: <https://pubmed.ncbi.nlm.nih.gov/31484770/>
- S42: <https://www.cs.cmu.edu/afs/cs.cmu.edu/Web/People/bmclaren/pubs/AnEtAl-RevisitingTheHintButton-LAK2026.pdf>
- S43: <https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=2060160>

[S1]: https://store.steampowered.com/app/2060160/The_Farmer_Was_Replaced/
[S2]: https://thefarmerwasreplaced.wiki.gg/wiki/Name_Scopes
[S3]: https://thefarmerwasreplaced.wiki.gg/wiki/Unlocks
[S4]: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1818118366173343
[S5]: https://thefarmerwasreplaced.wiki.gg/wiki/Operation_Costs
[S6]: https://thefarmerwasreplaced.wiki.gg/wiki/Execution_Details
[S7]: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1785774543525828
[S8]: https://thefarmerwasreplaced.wiki.gg/wiki/Pumpkins
[S9]: https://thefarmerwasreplaced.wiki.gg/wiki/Sunflowers
[S10]: https://thefarmerwasreplaced.wiki.gg/wiki/Polyculture
[S11]: https://thefarmerwasreplaced.wiki.gg/wiki/Cactus
[S12]: https://thefarmerwasreplaced.wiki.gg/wiki/Mazes
[S13]: https://thefarmerwasreplaced.wiki.gg/wiki/Dinosaurs
[S14]: https://thefarmerwasreplaced.wiki.gg/wiki/Megafarm
[S15]: https://thefarmerwasreplaced.wiki.gg/wiki/Auto_Unlocks
[S16]: https://thefarmerwasreplaced.wiki.gg/wiki/Leaderboard
[S17]: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1813041031241391
[S18]: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1847920302248386
[S19]: https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1849458702694493
[S20]: https://steamcommunity.com/app/2060160/reviews/?browsefilter=toprated&filterLanguage=english
[S21]: https://www.gamingonlinux.com/2025/10/the-farmer-was-replaced-is-a-satisfying-way-to-learn-a-little-programming-with-automation/page=1/
[S22]: https://steamcommunity.com/app/2060160/negativereviews/?browsefilter=toprated&filterLanguage=english
[S23]: https://steamcommunity.com/stats/2060160/achievements
[S24]: https://gamedeveloper.com/design/postmortem-zachtronics-industries-i-spacechem-i-
[S25]: https://softwareengineeringdaily.com/wp-content/uploads/2025/12/SED1884-Zachtronics.txt
[S26]: https://cf-www.factorio.com/blog/post/fff-342
[S27]: https://screeps.com/forum/topic/2673/help-me-decide-to-buy-this-game-answering-me-these-negative-steam-reviews/10
[S28]: https://steamcommunity.com/app/1812820/negativereviews/?browsefilter=toprated&filterLanguage=english
[S29]: https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=1812820
[S30]: https://steamcommunity.com/app/375820/reviews/?browsefilter=toprated&filterLanguage=english
[S31]: https://steamcommunity.com/app/792100/negativereviews/?browsefilter=toprated&filterLanguage=english
[S32]: https://steamcommunity.com/app/1444480/negativereviews/?browsefilter=toprated&filterLanguage=english
[S33]: https://steamcommunity.com/app/619150/negativereviews/?browsefilter=toprated&filterLanguage=english
[S34]: https://research-portal.uu.nl/en/publications/a-meta-analysis-of-the-cognitive-and-motivational-effects-of-seri/
[S35]: https://faculty.washington.edu/ajko/papers/Lee2015EvaluatingGidget.pdf
[S36]: https://eprints.whiterose.ac.uk/189921/1/LearningByDoingCuttingAndIacovides090822.pdf
[S37]: https://ouci.dntb.gov.ua/works/4KnMgZq7
[S38]: https://pubmed.ncbi.nlm.nih.gov/31556629/
[S39]: https://pubmed.ncbi.nlm.nih.gov/16719566/
[S40]: https://eric.ed.gov/?id=EJ1478558
[S41]: https://pubmed.ncbi.nlm.nih.gov/31484770/
[S42]: https://www.cs.cmu.edu/afs/cs.cmu.edu/Web/People/bmclaren/pubs/AnEtAl-RevisitingTheHintButton-LAK2026.pdf
[S43]: https://api.steampowered.com/ISteamUserStats/GetGlobalAchievementPercentagesForApp/v2/?gameid=2060160
