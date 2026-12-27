# Competitors, use case and feasibility

Checked 27 December 2026. [Sn] points to the source list. Undated store and site facts were read that day.
**Verified** = read on the source. **Estimate** = a third-party model. **Inferred** = our reasoning.

## 1. Verdict

- **Build it, but small.** As a learning and portfolio project: yes. As a business: unproven, plan for almost no income.
- **"No game teaches system design, cloud and AI inference" is false.** Server Survival does it free. System Design Inc. is coming to Steam with a demo out now.
- **The gap that is left is narrow:** we found no game where *the code you write* is the backend (worker, queue, cache, scheduler) and must survive live load in one growing world.
- **"DSA to inference in one world" is not a selling point yet.** It is a large content bill. Prove one slice first.

## 2. Competitors

"Reviews" are Steam user reviews. "EN" means the store page showed the English count only.

### 2a. Direct threats

| Product | What it teaches | Price and traction | Gap left |
|---|---|---|---|
| **Server Survival** (open source, Nov 2025) [S1][S2] | Cloud architecture as tower defence. 26 services, 25 levels, and an AI chapter with an inference gateway and GPU batching | Free, MIT. 6,559 stars, last push 8 Dec 2026 | You place boxes. You write no code |
| **System Design Inc.** (Steam) [S3] | 38 contracts in Junior, Mid, Senior and AI Engineering tracks. SLA, budget, crashes, RAG, semantic cache | Not released, no price or reviews. Demo out; a tracker dates it 23 Dec 2026 [S4] | The page describes wiring on a canvas, not coding |
| **FORK BOMB** (Steam, 2 Oct 2026) [S5] | Python-like code for machines that copy themselves; send/receive messages | $9.99, 10 reviews, 100% positive | No backend or infra. Low traction is a warning |
| **Code: Terraform** (Steam, 9 Sep 2026) [S6] | Python-like code runs a planet base | $14.99, 451 reviews, 83% | Not backend. Critics dislike the AI-made feel, waiting and shallow puzzles [S7] |
| **k8sgames** (browser) [S8] | Kubernetes: 20 levels, 29 incidents, typed kubectl | Free, about 1.5k stars | Commands, not programs. Kubernetes only |
| **Uptime: A Cloud Provider Sim** (Steam, 17 Jul 2026) [S9] | Racks, cabling, real switching and routing | $9.99, 94 reviews, 92% | Hardware. Players like the realism, dislike waiting and the text [S10] |
| **Data Center** (Steam, 31 Mar 2026) [S11] | Racks and cables | $8.99, 1,129 reviews, 77% | Critics want deeper networking and automation [S12] |

**Datacenter tycoons are crowded.** A Steam search also shows Five Nines, SYSADMIN Hell, PacketFord, Cloud Town, AI Data Center Tycoon, Data Center Inc. and more, many from late 2026 or still unreleased [S13]. Avoid racks and cables.

**System design simulators are crowded too**, and most look free: SysSimulator (56 blueprints, 28 chaos scenarios) [S14], PaperDraw (its author claimed 1,000-1,500 daily users) [S15], sdsim, ScaleMySystems, Sketchy Systems, Breakscale, Causality, InfraSim [S16]. On Hacker News the ones we checked got only 1 to 3 points each [S17]. **Inferred: easy to build, hard to get noticed.**

**AI inference games exist:** Inference Inc. and "Inference business simulator" (11 points on Hacker News, 5 Nov 2026) are economy games [S17][S18]. IT THINKS! (19 Nov 2026, $14.99) builds a GPU from logic gates [S13].

### 2b. Programming games

| Game | Teaches | List price | Reviews | Owners (SteamSpy estimate) [S19] |
|---|---|---|---|---|
| The Farmer Was Replaced [S20] | Python-like basics, some algorithms | $9.99 | 4,765 EN, 95% | 200k-500k (too low, see section 5) |
| Bitburner | JavaScript automation | Free | 6,096 EN, 94% | 500k-1M |
| Screeps: World | JavaScript, always-on colony MMO | $19.99 | 1,954, 86% | 200k-500k |
| Turing Complete | Logic gates to CPU | $19.99 | 3,171 EN, 94% | 500k-1M |
| while True: learn() | Machine learning ideas, visual | $12.99 | 3,214 EN, 88% | 500k-1M |
| TIS-100 | Assembly-style puzzles | $6.99 | 2,596 EN, 97% | 500k-1M |
| EXAPUNKS | Assembly-like agents | $19.99 | 1,387, 96% | 200k-500k |
| JOY OF PROGRAMMING (2025) | Real Python, robots | $17.99 | 388, 75% | 20k-50k |
| **Database Detective** (17 Jul 2026) [S21] | SQL through crime cases | $14.99 | 1,375, 97% | see section 5 |

**What players say (small samples of top-rated reviews, not a survey):**

- *Farmer, praise:* makes coding fun again. Fans include working developers, beginners, students and a teacher [S22].
- *Farmer, complaints:* sudden difficulty jumps, weak editor and docs, idle mid-game, lost work [S23]. Hacker News users add that breaking API changes hurt, and that such games can feel like unpaid work [S24].
- *Joy of Programming, complaints:* poor docs, unclear tasks, too hard for beginners yet too basic for experts, and the same code giving different results [S25].

### 2c. Learning platforms

| Platform | Covers | Price and traction | Gap left |
|---|---|---|---|
| **Boot.dev** | Backend, DSA, Docker, Kubernetes, with game rewards | ₹7,999/year in India; claims 1.41M students [S26] | A course with XP, not a world. **Strongest rival for breadth** |
| **SadServers** | Fixing real broken Linux, Docker and Kubernetes servers | Free tier; Pro $9/month, 150+ scenarios [S27] | Realistic, but separate tasks |
| **KodeKloud** | DevOps, cloud, AI labs, some with GPUs | Paid tiers, prices not visible to us [S28] | Labs, not a game |
| **Codewars** | Small coding puzzles | Core reported free; Red about $5/month [S29] | No systems |
| **CodinGame** | Bot battles, puzzles | Reported free for players [S29] | No infra |
| **CodeCombat** | Beginner coding | About $9.99/month [S29] | Aimed lower |
| **Gossip Glomers** (Fly.io) | Real distributed systems tasks | Free [S30] | Strong content, no game loop |

DSA role-playing games also exist on GitHub (DSA Quest, AlgoQuest) [S31]. We found no sign of large use.

## 3. Is there a true gap?

**For:**
- Our searches of Steam, GitHub, Hacker News and the web found no game with code as the backend under load. The diagram games do not let you code; the coding games do not teach infra.
- Farmer's publisher calls programming games underserved: they do well on Steam and there are few [S32].
- Database Detective shows a solo developer can win with *one* job-relevant skill.

**Against:**
- The parts are already free and good. Few people may need them joined.
- Topics need different play. DSA suits short puzzles. System design is about trade-offs. DevOps is about diagnosis. One loop may fit none well.
- Audience splits. Beginners cannot reach inference; seniors are bored by arrays. Joy of Programming's reviews show this trap.
- Every new domain needs its own simulation, docs, hints and balance. That is heavy for one person.
- The best examples are narrow: farming, SQL, CPUs. Boot.dev has the breadth, but as a course.

**Verdict:** the gap is real but narrow. The *full* breadth is probably unfilled because it is costly and splits the audience, not because nobody thought of it. The *code under load* slice looks open. A missed or private project is possible.

## 4. Who is it for?

| Audience | Job it does | Evidence | Fit |
|---|---|---|---|
| **Working juniors, 0-3 years, who like automation games** | "Let me feel production problems I do not get at work" | Developers praise Farmer [S22]; IT staff play Uptime [S10] | **Best first** |
| Interview candidates | Practise system design | PaperDraw's author says most users are preparing for interviews [S15]. In a CoderPad survey of about 650 people, recruiters reported algorithm questions (43%) and system design (38%) [S33] | Good second. Crowded and free |
| Students, total beginners | Learn to code | Large demand | Poor. Farmer and Boot.dev own it |
| Bootcamps, teachers | Class activity | A teacher and a researcher reviewed Farmer well [S22] | Later. Slow sales |
| Company onboarding | Safe incident practice | SadServers sells to hiring teams [S27]; we found no onboarding demand | Weak now |
| Content creators | Something fun to stream | Farmer passed 6.6M TikTok views [S34] | A channel, not a customer |

**Why working juniors:** they can already code, so no beginner course is needed. The builder is one, so testing is honest. They have the pain and some money.

**Demand signals:** SadServers' launch got 597 points and 128 comments [S17], with people wanting it for interviews and training [S35]. A Farmer player asked for more games that use real languages [S36]. **Weak spot:** we found no large thread asking for this exact game.

## 5. Sales evidence

**The Farmer Was Replaced:**
- $9.99. One developer, a computer science student, first commercial game [S34].
- Early Access February 2023, full release 10 October 2025, so at least 2 years 8 months [S37]. Time before that is unknown.
- 247,000 sold in the 12 days after 1.0; over 500,000 lifetime by that report [S32].
- Over **one million** sold by 3 November 2026 (one trade outlet) [S38].
- It was not solo at launch. A three-person publisher joined in July 2025, redid the store page, translated into 11 languages and emailed about 10,000 influencers [S32].
- **It is no longer standing still:** a mining DLC and mobile version arrived on 2 November 2026 [S39].

**Database Detective** is the better model. Solo developer, several years of work [S21]. **Estimate:** about 64,000 copies (range 38,000-130,000), developer share about $410,000 [S40]. This is still a hit, not the norm.

**The normal case (Gamalytic estimates, 16 Dec 2026):** the median 2025 Steam indie game made $347 in its lifetime, about 40% made under $100, and about 8% passed $100,000 [S41].

**Realistic range for this project (inferred, not a forecast).** Database Detective's estimate implies 28-95 copies per review, and about 43% of list price kept. At $9.99:

| Case | Looks like | Copies | Kept before own tax |
|---|---|---|---|
| Most likely | FORK BOMB after 12 weeks | 0-1,000 | $0-4,000 |
| Good | Uptime | 2,500-9,000 | $11,000-39,000 |
| Very good | Code: Terraform | 12,000-43,000 | $50,000-185,000 |

Do not plan around Farmer.

**Where to publish:**

| Option | Cost | Use |
|---|---|---|
| Free web demo | Hosting only | **First.** One link, quickest feedback |
| Open source | Free | Best for portfolio and trust. Server Survival's stars show the pull. Anyone can copy it |
| itch.io | Default 10% share, seller can change it [S42] | Small paid test |
| Steam | $100 per game, recouped after $1,000 revenue [S43]; Coming Soon page for 2+ weeks [S44]; Valve keeps 30% under $10M [S45] | Only after the demo proves people return |

Suggestion: open-source the simulator, keep the later campaign and art closed until the sell-or-not decision. Do not run player code on your servers; SadServers hit cloud limits on launch day [S35].

## 6. Legal, in brief (not legal advice)

- **Free to use:** the idea and methods of play. US copyright does not cover a game's idea, name or rules [S46].
- **Not free to use:** code, art, text, sound, level content, and a close copy of the overall look. In *Tetris v. Xio* (2012) a clone lost although it copied no code, because it looked nearly the same [S47].
- **So:** no farm, no drone, no crop grid, no copied unlock tree, function names or docs. Also avoid a "The X Was Replaced" title; their DLC already uses that pattern.
- **Saying "inspired by":** US law allows naming a product to refer to it if you do not suggest endorsement [S48]. India's Trade Marks Act section 30 has a similar honest-use idea; we read only summaries, not the statute.
- **On Steam:** descriptions should not refer to other Steam products [S49]. Keep "inspired by" to the README and posts, never the title, logo or store text.
- Check asset, font and AI-content licences before selling.

## 7. Does it help his own goals?

**Does playing beat LeetCode for interviews? No.** We found no study comparing them.
- A major review rates practice testing and spaced practice as the two strongest study methods [S50]. Timed problems are exactly that.
- A 2023 meta-analysis found game concepts help programming learning modestly (d = 0.4), mainly through *levels*. Points, badges and leaderboards showed no significant effect [S51].

**Where a game can win:** queues, back-pressure, caching, retries, failure and cost. You see these change over time, which LeetCode does not show. **Building** the simulator teaches more than playing it (inferred).

**To earn his time, the game must:**
1. Ask for code from a blank editor, not multiple choice.
2. Hide some test loads, so memorised answers fail.
3. Bring old ideas back days later in a new setting.
4. End each stage with "explain your trade-off", as an interviewer would.
5. Run the same code the same way every time.

**Rule:** direct DSA practice comes first each day. The game gets leftover time. If practice drops for two weeks, pause the game.

**What makes it a strong portfolio piece:** a live link that works in 30 seconds; a deterministic engine with tests; safe running of untrusted code; a short design document with real trade-offs; numbers from real players. We found no strong survey on how much portfolios matter for juniors.

## 8. Working names

Checked on Steam store search, web search, GitHub names and the .com registry. This is **not** a trademark search. "Free" means no record found that day.

| Name | Steam | Web / GitHub | .com |
|---|---|---|---|
| **Packet Orchard** | None | None found. Slightly near farming, so avoid farm art | Free |
| **Prodfall** | None | None found. "Prod falls over" | Free |
| **Rackfall** | None | One empty-looking repo. Suggests hardware | Free |
| Uptime Island | None | Close to Steam's "Uptime" | Free |
| Queuehaven | None | A small board-game queue tool | Taken |
| Cronhaven | None | A GitHub account sharing ops prompts | Taken |
| Relay Town | None | A few small repos | Taken |
| Tickforge | None | 79 repo matches, including a game server | Taken |

**Picks: Prodfall first, Packet Orchard second.** Rejected: Shardlands (a tabletop campaign), Daemon Garden (a small web game), Throughput and Nine Nines (already on Steam).

## 9. Kill criteria

The numbers are our judgement, not industry standards.

| When | Stop or shrink if |
|---|---|
| Before coding | After playing Server Survival and the System Design Inc. demo for 2 hours each, he cannot name what his does better |
| 4 weekends | No playable loop. Cut scope by half |
| First 10 testers (juniors, not close friends) | Fewer than 5 finish the first 20 minutes, or fewer than 3 come back unasked within a week |
| After 30 days public | Under 200 players, or under 10% return on another day. Keep as portfolio, stop selling plans |
| Any time | A rival ships code-under-load with good reviews. Change angle or stop |
| Any time | Interview practice drops for 2 weeks |
| Before paying for Steam | Under 100 people asked to be told about the full version |

## 10. Narrowest version worth building

**One world, one service, one language, about 60-90 minutes of play, free in the browser.**

- Requests arrive. You write a small Python-like worker to handle them.
- About six steps: loop, hash map lookup, queue, priority queue, cache with eviction, retry with a limit.
- Traffic grows, one dependency fails, and your old code breaks for a reason you can see.
- One score: requests served in time per unit of cost.
- **Leave out:** Kubernetes, real cloud, GPUs, multiplayer, accounts, story, Steam.

This tests the only new claim: *writing the backend yourself is fun*. If it works, inference batching is the best second chapter, because it reuses queues, scheduling and caching.

**Positioning:** *For junior developers who have outgrown coding puzzles, a game where the code you write is the backend, and the traffic never stops growing.*

## 11. Not verified

- Total reviews in all languages for games marked EN; Steam's review service refused our requests.
- True sales of any game except figures given to the press. The one-million figure has one source.
- KodeKloud's prices; PaperDraw's current use and price; traction of most free simulators.
- We read store pages and reviews. We did not play any rival.
- "Nobody has done this" can never be proven; we can only say we did not find it.

## Sources

Read 27 Dec 2026 unless marked *(search result only)*, meaning we saw the summary, not the page.

- S1 https://github.com/pshenok/server-survival
- S2 https://api.github.com/repos/pshenok/server-survival
- S3 https://store.steampowered.com/app/5801190/System_Design_Inc/
- S4 https://steamraw.com/app/5891610/system-design-inc-demo *(search result only)*
- S5 https://store.steampowered.com/app/5189090/
- S6 https://store.steampowered.com/app/868160/
- S7 https://steamcommunity.com/app/868160/negativereviews/
- S8 https://github.com/rohitg00/k8sgames
- S9 https://store.steampowered.com/app/4813880/
- S10 https://steamcommunity.com/app/4813880/reviews/
- S11 https://store.steampowered.com/app/4170200/
- S12 https://steamcommunity.com/app/4170200/negativereviews/
- S13 Steam store search and app details, e.g. https://store.steampowered.com/api/storesearch/?cc=us&l=english&term=datacenter
- S14 https://syssimulator.com/
- S15 https://hnshowcase.com/post/47218878/paperdraw-dev-a-system-design-simulator (2 Mar 2026)
- S16 https://sdsim.vercel.app/ , https://www.scalemysystems.com/ , https://sketchysystems.dev/ , https://github.com/xevrion/breakscale , https://causality-lab.vercel.app/ , https://petalformllc.com/apps/infrasim/ *(search results only)*
- S17 Hacker News search: https://hn.algolia.com/ ; SadServers launch 26 Oct 2022: https://news.ycombinator.com/item?id=33344142
- S18 https://inferenceinc.bamboosec.com/ *(search result only)*
- S19 https://steamspy.com/ (per-app data)
- S20 https://store.steampowered.com/app/2060160/ ; others in the table: app IDs 1812820, 464350, 1444480, 619150, 370360, 716490, 2216770
- S21 https://store.steampowered.com/app/3950130/ ; developer background: https://en.techinbengali.com/database-detective-minor-crimes-division-sql-game-2026/ *(search result only)*
- S22 https://steamcommunity.com/app/2060160/positivereviews/
- S23 https://steamcommunity.com/app/2060160/negativereviews/
- S24 https://news.ycombinator.com/item?id=45674676 (22 Oct 2025)
- S25 https://steamcommunity.com/app/2216770/negativereviews/
- S26 https://www.boot.dev/pricing
- S27 https://sadservers.com/pricing and https://sadservers.com/
- S28 https://kodekloud.com/pricing
- S29 https://officebook.dev/tools/codewars/ , https://www.boot.dev/blog/education/best-coding-games , https://www.myengineeringbuddy.com/blog/codecombat-reviews-alternatives-pricing-offerings/ *(search results only)*
- S30 https://fly.io/dist-sys/ *(search result only)*
- S31 https://github.com/murugavel03/gamified-dsa-learning , https://github.com/bindagearyan-bit/AlgoQuest *(search results only)*
- S32 https://www.gamesmarket.global/metaroot-how-a-super-small-publisher-landed-a-really-big-hit/
- S33 https://coderpad.io/survey-reports/coderpad-state-of-tech-hiring-2026/ (2026 edition)
- S34 https://www.gamesmarket.global/product-showcase-the-farmer-was-replaced-39bbf2c8f0343b931750ff95dacf68d6/ (14 Oct 2025)
- S35 https://news.ycombinator.com/item?id=33344142 (26 Oct 2022)
- S36 https://steamcommunity.com/app/2060160/discussions/0/578250068925096701/ (18 Jan 2025)
- S37 https://seanandvon.com/stories/a-solo-swiss-developer-s-coding-game-sold-247-000-copies-in-12-days-after-leavin
- S38 https://www.gamesmarket.global/the-farmer-was-replaced-1m-sales-mobile-port-and-the-miner-was-replaced/ (3 Nov 2026)
- S39 https://steamdb.info/patchnotes/26379745/ , https://beststemgames.com/news/the-farmer-was-replaced-comes-to-mobile-on-november-227102026 *(search results only)*
- S40 https://steamstat.io/app/3950130
- S41 https://intheindie.com/articles/gamalytic-2026-steam-indie-revenue-report (16 Dec 2026)
- S42 https://itch.io/updates/introducing-open-revenue-sharing (2015) *(search result only)*
- S43 https://partner.steamgames.com/doc/gettingstarted/appfee
- S44 https://partner.steamgames.com/doc/store/coming_soon
- S45 https://fortune.com/2018/12/01/steam-valve-developer-revenue-agreement/ (1 Dec 2018) *(search result only)*
- S46 https://www.copyright.gov/register/tx-games.html
- S47 https://en.wikipedia.org/wiki/Tetris_Holding,_LLC_v._Xio_Interactive,_Inc. *(search result only)*
- S48 https://www.ce9.uscourts.gov/jury-instructions/civil/chapter-15/15-26-defenses-nominative-fair-use/ ; India: https://blog.ipleaders.in/section-30-of-trade-marks-act-1999/ *(search results only)*
- S49 https://partner.steamgames.com/doc/store/page/description *(search result only)*
- S50 https://www.psychologicalscience.org/publications/journals/pspi/learning-techniques.html (2013) *(search result only)*
- S51 https://repositorio.iscte-iul.pt/handle/10071/29213 (2023) *(search result only)*
