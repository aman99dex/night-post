# 05. Cloud, DevOps and AI inference as game mechanics

Checked on 27 December 2026. Labels: **[V]** = checked in the linked source. **[D]** = my own design idea or number. **[R]** = I ran it.

## 1. Short answer

- The best mechanics are ones where **time, memory or money runs out for the real reason**. The player's code decides who gets the resource.
- AI inference fits this game best. A GPU server is a scheduling game: limited memory, a clock, and a queue.
- Build these five first (★ in the map): **4 bin packing, 9 canary and rollback, 11 autoscaler lag, 19 KV cache memory, 20 continuous batching**.
- Level 20 works in a real simulation. At 2.5 requests/s, on-time answers per second went from 0.00 (static batching) to 1.06 (tempting fix) to 1.55 (good policy). **[R]**
- My first "good" policy lost to a simpler one. Section 5 explains why. Simulate every level before you build it.

## 2. Level map

Every row is a design **[D]**. The facts behind it are linked in section 3. "Needs" lists earlier levels. "Laptop check" is the real-tool task.

### Chapter A. One machine, then many

| # | Needs | Situation and concept | Player writes | Naive way and visible failure | Win metric | Laptop check | Interview question |
|---|---|---|---|---|---|---|---|
| 1 Memory limits | none | Workers grow while they work. OOM kill | `set_limit(job, mem)` from measured use | One guess for all: low limit kills the job and loses its work; high limit wastes the machine | Jobs done, zero kills, memory used | `docker run -m` a leaky script, find the OOM kill | Pod says OOMKilled. What do you do? |
| 2 CPU throttling | 1 | CPU over the limit slows, memory over the limit kills | CPU and memory limits per job | Treats both the same: job never dies but misses its deadline | p95 job time | `docker run --cpus`, time it | Why is my pod slow but not restarting? |
| 3 Health checks | 1 | Slow starters and stuck workers. Startup, readiness, liveness | Three check functions | One check for all: restarts healthy busy workers, load moves to the rest, all fall over | Failed requests | kind: break then fix three probes | Liveness or readiness? |
| 4 ★ Bin packing | 1 | Place pods on machines by their requests | `place(pod) -> node` | First fit in arrival order: big pods stay Pending while free space sits in small gaps | Nodes paid for, pods pending | kind with 3 nodes: make a pod Pending, explain the event | Nodes are 40% used. Why is my pod Pending? |
| 5 Zone failure | 4 | One zone goes dark mid-level | Spread rule plus spare capacity | Tight packing from level 4: every replica was in the dead zone | Uptime against cost | kind: label nodes as zones, add spread rule, drain one | How much spare for 3 zones? |

### Chapter B. Shipping changes

| # | Needs | Situation and concept | Player writes | Naive way and visible failure | Win metric | Laptop check | Interview question |
|---|---|---|---|---|---|---|---|
| 6 CI graph | none | Build steps depend on each other | `run(step)` when its inputs are ready | One by one: idle runners; wrong order: step fails | Finish time | GitHub Actions with `needs` | How would you cut a 30-minute pipeline? |
| 7 Build cache | 6 | Reuse old outputs safely | `cache_key(step)` | Key too wide: stale, wrong build ships; too narrow: never hits | Time, zero stale builds | Actions cache keyed on a lock file | What goes in a cache key? |
| 8 Rolling update | 3 | Swap versions without dropping traffic | Surge, unavailable, wait-for-ready loop | Replace all at once: capacity hits zero | Failed requests, extra cost | kind: `rollout status`, bad image, `rollout undo` | Rolling or blue-green? |
| 9 ★ Canary and rollback | 8, 13 | New version may be bad. Small sample first | Traffic share, compare with old version, promote or roll back | Ship to 100%: budget gone. Judge after 5 requests: good version rolled back | Error budget left, ship time | kind: two Deployments, k6 load, script the decision | How big and how long is a canary? |
| 10 Blue-green and DNS | 8 | Two full sets, clients cache the address | Lower TTL, wait, switch, drain | Kill old set at once: clients with the cached address fail | Failed requests | Local DNS container with short TTL | Why is traffic still on the old IP? |

### Chapter C. Load and incidents

| # | Needs | Situation and concept | Player writes | Naive way and visible failure | Win metric | Laptop check | Interview question |
|---|---|---|---|---|---|---|---|
| 11 ★ Autoscaler lag | 3 | Traffic jumps, new pods need time | `desired(metrics)` | Scale on CPU: it stops at 100%, so scaling climbs in steps, then overshoots | Late requests, pod-minutes | kind with metrics-server and HPA, k6 spike | Why did autoscaling not save us? |
| 12 Near saturation | 11 | Queue wait explodes near 100% busy | Queue limit and shedding | "Use 99%": waits 1,000 ms for 10 ms work | p95, accepted work | k6 at 50, 80, 95% of capacity | Why not run at 95%? |
| 13 Golden signals | 3 | You see only what you measure, each probe costs | Choose metrics and labels | Average looks fine while the slowest 5% fail | Time to find the fault | Prometheus and Grafana, p95 panel | What do you monitor first? |
| 14 Burn-rate alerts | 13 | Page only when the budget is in danger | Two-window alert rule | Fixed threshold: pages all night, or misses a slow leak | Detection time, false pages | `promtool` rule unit tests | What is an error budget? |
| 15 Retry storm | 12 | Clients retry failed calls | Backoff, jitter, retry cap | Instant retries keep a recovered service down | Time to recover | k6 with and without jitter | How do you stop a retry storm? |

### Chapter D. Infrastructure as code and access

| # | Needs | Situation and concept | Player writes | Naive way and visible failure | Win metric | Laptop check | Interview question |
|---|---|---|---|---|---|---|---|
| 16 Plan and graph | 6 | Desired state against real state | `plan()` diff, then ordered `apply()` | Re-run create script: duplicates, or deletes the network first | Actions used, zero downtime | OpenTofu with local files and Docker provider | What does plan do? |
| 17 Drift | 16 | Someone changes the world by hand at night | Detect loop: adopt or revert | Blind apply wipes the emergency fix | Correct state, fixes kept | Edit a managed file, run `tofu plan` | Prod was changed by hand. Now what? |
| 18 Least privilege | 16 | Robots carry keys, one gets stolen | Allow-list per robot from its access log | `*` for all: thief empties everything; too tight: work stops | Damage reached, jobs blocked | kind RBAC, `kubectl auth can-i` | How do you narrow a wide role? |

### Chapter E. AI inference

| # | Needs | Situation and concept | Player writes | Naive way and visible failure | Win metric | Laptop check | Interview question |
|---|---|---|---|---|---|---|---|
| 19 ★ KV cache memory | 1 | Every token of every chat takes GPU memory | `can_admit(req)` in blocks | Count requests, not tokens: long chats overflow. Reserve the maximum: GPU sits empty | Chats served, evictions | llama.cpp: raise context and slots, compare memory with the formula | How many users fit on this GPU? |
| 20 ★ Continuous batching | 19, 12 | Refill the batch every step | Admission and prompt budget | Wait for the whole batch: one long answer holds everyone | On-time answers/s | `llama-batched-bench` with 1 to 16 sequences | Static or continuous batching? |
| 21 Prefix cache | 19 | Many prompts start the same | Match, reuse, evict blocks | Timestamp at the start of the prompt: zero hits. Evict a shared root: all recomputed | Prompt tokens skipped, TTFT | llama.cpp prompt cache on and off | How do you order a prompt for caching? |
| 22 Quantise | 19 | Smaller weights: more room, some errors | Precision per task group, using an eval set | Smallest for all: speed up, quality gate fails | Cost per correct answer | Two quant levels, 30 fixed questions | What does 4-bit cost you? |
| 23 Speculative decoding | 20 | A small model guesses, the big one checks | Guess length from live acceptance | Always guess 4: gain vanishes on hard text or a full GPU | Time per token | llama.cpp with a draft model | When does it hurt? |
| 24 Split the work | 20 | Model too big, or prompts stall answers | Split across GPUs, or separate prompt and answer pools | Split a small model over slow links: slower. Wrong pool ratio: one pool idle | On-time answers per GPU | Paper exercise: size it, explain it | Tensor or pipeline parallel? |
| 25 Model router | 22, 15 | Cheap and strong models, one goes down | Route, check, escalate, fall back with a deadline | Strong for all: broke. Cheap for all: fails evals. Endless fallback: late | Cost per correct, on-time answer | Two small Ollama models and a 30-row eval | How do you cut LLM cost safely? |

## 3. Facts and formulas for an honest simulator

| Idea | Formula or fact | Worked example **[R]** | Where the simple model is wrong |
|---|---|---|---|
| CPU and memory limits | CPU limits throttle; memory limits end in OOM kills [1] | Level 2 | Kernel kill timing is not exact |
| Placement | Scheduler adds up **requests**, not real use [1]; it filters, then scores [2]; `MostAllocated` packs tightly [3] | Node 10, pods 3,3,3,3,7,7,7,7: first fit uses 5 nodes, largest first uses 4 | Real pods have several resources, affinity, and arrive one at a time |
| Probes | Bad liveness probes can cause cascading failures [4] | Level 3 | Real probe settings have several timers |
| Rolling update | `maxUnavailable` and `maxSurge`; default unavailable is 25% [5] | 10 replicas, 2 unavailable, surge 3: 8 to 13 pods, more while old ones stop | Slow shutdown, connections in flight |
| Canary | 20% errors on 5% of traffic gives 1% overall [6] | At 99.9%, that burns 10 times budget speed | Few requests means a noisy verdict |
| Zones | AWS advises spare capacity in advance, not scaling after the failure [7] | 3 zones, survive one: run 150% of need (own maths) | Partial zone faults are harder |
| DNS | Resolvers cache for the TTL; AWS suggests 60 to 172,800 s [8] | Wait at least one old TTL before removal | Some clients ignore TTL |
| Autoscaler | `ceil(replicas × metric / target)`, 15 s loop, 10% tolerance, 5 min scale-down window [9] | Below | Real HPA treats unready pods and missing metrics carefully |
| Queueing (M/M/1) | response = service time / (1 − busy share) [10] | 10 ms work: 50 ms at 80%, 100 at 90, 1,000 at 99 | Assumes one server, random arrivals, steady load |
| Burn rate | 14.4 over 1 h (and 5 min) pages, 6 over 6 h (and 30 min) pages, 1 over 3 days makes a ticket [11] | 2% × 720 h / 1 h = 14.4 | Poor for low traffic |
| Graph walk | Terraform runs a node once its dependencies finish, 10 at a time by default [12] | Level 16 | Real APIs fail halfway |
| KV bytes per token | 2 × layers × KV heads × head size × bytes. NVIDIA gives the older form with hidden size [13]; grouped KV heads shrink it [14] | Qwen3-8B [15]: 2×36×8×128×2 = **147,456 B**; 32,768 tokens = 4.5 GiB | Sliding-window, hybrid and compressed caches differ |
| Max chats | (GPU memory × share − weights) / (KV per token × tokens per chat) | H100 80 GB [16], 92% share, weights 16.38 GB [17], 2,048 tokens: about **189** | Ignores working buffers |
| Decode speed | step ≥ (weights + active KV) / bandwidth [18] | H100 at 3.35 TB/s: at most 204 tokens/s for one chat; 32 chats at 2,048 tokens: at most 4,116 total | On one 7B test, L4 reached 81% of this limit, **H100 only 27%** [18] |
| Prefill | about 2 × parameters × tokens / FLOPS (common estimate) | 2,000 tokens on H100 (989 TFLOPS [19]): 33 ms at best | Ignores attention growth and real efficiency |
| Prefix cache | vLLM hashes each full block with its parent hash, evicts least recently used [20]; SGLang uses a radix tree [21] | 1,000 shared tokens = 62 full blocks of 16 | Many servers also need cache-aware routing |
| Speculation | speed-up = (1 − a^(k+1)) / ((1 − a)(k·c + 1)) [22] | k=4, c=0.1: accept rate 0.8 gives 2.40×, 0.3 gives 1.02× | Assumes spare compute; full GPUs gain less |
| Cost per million tokens | hourly price / tokens per hour × 1,000,000 | $1/h (made-up): $0.93 at 300 tokens/s, $3.19 at 87 | Ignores idle time |

**Autoscaler run [R].** 4 pods, 50 requests/s each. Load jumps to 600/s; pods take 60 s to start; target 70%.

| Scale on | Pod targets | Backlog clear at | Final pods |
|---|---|---|---|
| CPU (stops at 100%) | 6, 9, 13, 19, 28, 40 | 333 s | 40 |
| Requests per second | 18 at once | 139 s | 18 |
| 18 pods ready before the jump | none | no backlog | 18 |

If new machines are needed as well, the Kubernetes autoscaler FAQ says the total is usually about 5 minutes [23].

**More inference facts [V]**

- Orca introduced scheduling per iteration, not per request [24]. The vLLM paper measured only 20.4% to 38.2% of KV memory holding real tokens in older systems. Its paged memory gave 2 to 4 times the throughput [25].
- Chunked prefill cuts long prompts into pieces so running answers do not stall [26]. vLLM has it on by default where possible, and runs decodes first [27].
- When KV memory is full, vLLM evicts a request and recomputes it later [27].
- Splitting prefill and decode helps control both latencies. vLLM's docs say it does **not** improve throughput and call it experimental [28]. DistServe reports more requests *within latency targets* [29]. Score level 24 on on-time answers.
- Tensor parallel is the first choice when a model fits one multi-GPU node; add pipeline parallel across nodes [30].
- RouteLLM reports over 2 times lower cost in some cases with no quality loss [31].

## 4. Links from DSA

| DSA idea | Used in | Why it is real |
|---|---|---|
| Heap | 20, 25 | Pick the next request by deadline or priority |
| Trie, radix tree | 21 | SGLang's RadixAttention [21]. vLLM uses chained hashes, so teach both |
| Hash map and linked list (LRU) | 7, 21 | Cache eviction |
| Bin packing, knapsack | 4, 19 | Exact answer is slow, so use a greedy rule |
| Sliding window | 14, 15 | Burn rate, rate limits |
| Topological sort | 6, 16 | CI `needs` [32], Terraform graph [12] |

## 5. Full spec: level 20, "Keep the furnace full"

**Situation [D].** One GPU answers chats. Each step, every running chat gets one token. New chats must first have their prompt read. Player code runs before each step.

**Win metric.** On-time answers per second. On time = first token within 2.0 s **and** average gap between later tokens at most 150 ms. These limits are mine. TTFT and TPOT follow the usual definitions [33].

### API

| Function | Meaning |
|---|---|
| `gpu.finished()` | No work left |
| `gpu.waiting()` / `gpu.running()` | Lists of requests, oldest first |
| `r.prompt`, `r.max_new`, `r.arrived` | Known facts. The true answer length is hidden |
| `gpu.kv_free()` / `gpu.kv_total()` | Memory blocks (16 tokens each) |
| `gpu.kv_need(r, worst=False)` | Blocks for the prompt, or for prompt plus `max_new` |
| `gpu.admit(r, reserve=False)` | Start a chat; `False` if it does not fit |
| `gpu.set_prefill_budget(n)` | Most tokens to process per step; decodes go first |
| `gpu.step()` | Run one step, time passes |

### Numbers

| Item | Value | Source |
|---|---|---|
| Model | Qwen3-8B, 16-bit, 16.381 GB, 147,456 B KV per token | [15], [17] |
| GPU | Like an NVIDIA L4: 24 GB, 300 GB/s, 121 TFLOPS (half of the 242 "with sparsity") | [34] |
| Efficiency | 80% of bandwidth (near the 81% measured on L4); 50% of compute; 2 ms overhead | [18]; last two **[D]** |
| KV space | 24 GB × 0.92 − weights = 2,415 blocks = 38,640 tokens | **[R]** |
| Traffic | 300 requests, random arrivals. Prompt about 470 tokens on average (32 to 2,048), answer about 210 (8 to 1,024), `max_new` 1,024 | **[D]** |

```
step_time = max( (weights + 147456 × cached_tokens) / 240e9 ,
                 2 × 8.19e9 × tokens_this_step / 60.5e12 ) + 0.002
```

If memory fills, the newest chat is evicted and its tokens are read again later.

### Policies

```python
def bad(gpu):                      # static batching
    while not gpu.finished():
        if not gpu.running():      # wait for the whole batch to end
            for r in gpu.waiting():
                if not gpu.admit(r, reserve=True): break
        gpu.step()

def tempting(gpu):                 # refills, but reads whole prompts
    while not gpu.finished():
        for r in gpu.waiting():
            if not gpu.admit(r): break
        gpu.step()

def good(gpu):                     # refills, and reads prompts in chunks
    gpu.set_prefill_budget(256)
    while not gpu.finished():
        for r in gpu.waiting():
            if not gpu.admit(r): break
        gpu.step()
```

### Real results [R]

Mean of 20 fresh seeds (101 to 120). I chose the chunk size on other seeds (1 to 5).

| Load | Policy | Tokens/s | p95 first token | p95 token gap | On time | On-time answers/s |
|---|---|---|---|---|---|---|
| 1.0/s | bad | 86 | 355 s | 79 ms | 0.4% | 0.00 |
| 1.0/s | tempting | 176 | 0.48 s | 92 ms | 100% | 0.87 |
| 1.0/s | good | 177 | 0.56 s | 80 ms | 100% | 0.87 |
| 2.5/s | bad | 87 | 522 s | 79 ms | 0.4% | 0.00 |
| 2.5/s | refill, but reserve the maximum | 232 | 89 s | 95 ms | 12.3% | 0.14 |
| 2.5/s | tempting | 317 | 12.1 s | 132 ms | 66.9% | 1.06 |
| 2.5/s | good | 340 | 2.3 s | 91 ms | 91.8% | 1.55 |

What the runs teach:

- **The ladder is natural:** 0.00, 0.14, 1.06, 1.55. Suggested stars: 0.1, 1.0, 1.4 at 2.5/s.
- **`bad` has two faults.** It waits for the batch and also reserves the maximum. With the reservation removed it still got only 0.4% on time, so waiting alone is enough to fail.
- **Low load hides the difference** between tempting and good. The level needs rising traffic.
- **Extra free memory did not help.** Keeping 10% free cut evictions from 11.6 to 0, but on-time answers fell from 91.8% to 83.4%. Keeping 2% free made almost no difference (91.1%).
- **Chunk size has a sweet spot.** On the tuning seeds at 2.5/s, 128 gave 17% on time, 256 gave 99.7%, 512 gave 93%. My step formula causes this: about 250 prompt tokens fit "free" beside the memory-bound decode.
- **Luck matters.** At 2.5/s, single seeds for `good` ranged from 49% to 100%. Score on many seeds.

**Where it is unlike a real server:** prompt reading and decoding overlap perfectly here, so 256 is not advice for production. vLLM suggests above 8,192 for best throughput on small models with large GPUs, and smaller values such as 2,048 for smoother tokens [27]. The model also leaves out CPU scheduling, network and working buffers. It is kind to `bad`, because finished chats stop costing time.

## 6. Topics that are poor mechanics

| Topic | Why | Do this instead |
|---|---|---|
| Cloud product names, console clicks | Pure memory | Leave out; one page mapping concepts to names |
| YAML and Dockerfile syntax | Typing, not deciding | Laptop checks |
| Secrets storage | Base64 against encryption has no trade-off to play. Kubernetes stores Secrets unencrypted by default [35] | Short note; a stolen key event in level 18 |
| Incident roles and postmortems | They are about people | Write a one-page postmortem after a failed level |
| VPC, subnets, CIDR | Becomes a puzzle about notation | Laptop task |
| Attention maths, CUDA kernels | Too deep for a scheduler game | Reading list |
| Guardrails, prompt injection | A fake filter teaches false safety | Real red-team exercise on a small model |
| RAG quality | Depends on real text; simulated relevance is a made-up number | Real mini-project with an eval set |

## 7. Free laptop tools

Latest releases read from the GitHub API on 27 December 2026 **[V]**. I did not install or run any of them.

| Tool | Release | Licence | Note |
|---|---|---|---|
| Docker Desktop | not checked | Free for personal use [36] | Docker 29.8.0 is already on this machine |
| kind / k3d | v0.33.0 / v5.9.0 | Apache-2.0 / MIT | Choose kind; one is enough. HPA needs metrics-server [37] |
| GitHub Actions | hosted | Free on standard runners in public repos [38] | `act` v0.2.99 (MIT) runs workflows locally |
| OpenTofu | v1.13.13 | MPL-2.0 | `tofu test` supports mock providers [39] |
| Prometheus / Grafana | v3.17.0 / v13.4.1 | Apache-2.0 / AGPL-3.0 | `promtool` tests alert rules |
| k6 | v2.4.0 | AGPL-3.0 | Load generator |
| llama.cpp | v1.2.0 | MIT | Parallel slots, continuous batching on by default, `--metrics` [40] |
| Ollama | v0.40.26 | MIT | Most backends default to 1 parallel request; set `OLLAMA_NUM_PARALLEL` [41] |

Small model: the official Qwen3-0.6B Q8_0 file is 639 MB [42]. By the formula it uses 114,688 B of KV per token at 16-bit. llama.cpp's own sample table shows batching clearly: 41.6 tokens/s with 1 sequence, 465 with 32 [43].

**Chapter exams [D]:** A: fix a broken kind cluster. B: ship a bad version and roll back by script. C: survive a k6 spike and get one correct alert. D: rebuild after drift with an empty plan at the end. E: predict llama.cpp memory within 15% and explain the batching curve.

## 8. Not verified

- Whether players learn better this way. Only the laptop checks can show it.
- Level difficulty and fun. Only level 20 and the autoscaler were simulated; the other levels are designs.
- The 50% compute efficiency, the 2 ms overhead and the traffic shape. They are my choices.
- Laptop speed and memory for the tasks. I did not run them.
- The M/M/1 page is Wikipedia, not a primary source. The prefill formula is a common estimate without a primary source here.
- Speed-ups quoted from papers are the authors' own tests, read from abstracts.

## Sources

1. https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/
2. https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/
3. https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/
4. https://kubernetes.io/docs/concepts/workloads/pods/probes/
5. https://kubernetes.io/docs/concepts/workloads/controllers/deployment/
6. https://sre.google/workbook/canarying-releases/
7. https://aws.amazon.com/builders-library/static-stability-using-availability-zones/
8. https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/best-practices-dns.html
9. https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/
10. https://en.wikipedia.org/wiki/M/M/1_queue
11. https://sre.google/workbook/alerting-on-slos/
12. https://developer.hashicorp.com/terraform/internals/graph
13. https://developer.nvidia.com/blog/mastering-llm-techniques-inference-optimization/
14. https://arxiv.org/abs/2305.13245
15. https://huggingface.co/Qwen/Qwen3-8B/raw/main/config.json
16. https://www.nvidia.com/en-us/data-center/h100/
17. https://huggingface.co/Qwen/Qwen3-8B/raw/main/model.safetensors.index.json
18. https://arxiv.org/abs/2605.30571
19. https://www.baseten.co/inference-engineering/book/02-models/calculating-inference-bottlenecks/
20. https://github.com/vllm-project/vllm/blob/main/docs/design/prefix_caching.md
21. https://arxiv.org/abs/2312.07104
22. https://arxiv.org/abs/2211.17192 (Theorem 3.8)
23. https://github.com/kubernetes/autoscaler/blob/master/cluster-autoscaler/FAQ.md
24. https://www.usenix.org/conference/osdi22/presentation/yu
25. https://arxiv.org/abs/2309.06180
26. https://arxiv.org/abs/2403.02310
27. https://github.com/vllm-project/vllm/blob/main/docs/configuration/optimization.md
28. https://github.com/vllm-project/vllm/blob/main/docs/features/disagg_prefill.md
29. https://arxiv.org/abs/2401.09670
30. https://github.com/vllm-project/vllm/blob/main/docs/serving/parallelism_scaling.md
31. https://arxiv.org/abs/2406.18665
32. https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-jobs
33. https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html
34. https://www.nvidia.com/en-us/data-center/l4/
35. https://kubernetes.io/docs/concepts/configuration/secret/
36. https://docs.docker.com/subscription/desktop-license/
37. https://kubernetes.io/docs/tasks/run-application/horizontal-pod-autoscale-walkthrough/
38. https://docs.github.com/en/billing/concepts/product-billing/github-actions
39. https://opentofu.org/docs/cli/commands/test/
40. https://github.com/ggml-org/llama.cpp/blob/master/tools/server/README.md
41. https://github.com/ollama/ollama/blob/main/docs/faq.mdx
42. https://huggingface.co/Qwen/Qwen3-0.6B-GGUF/tree/main
43. https://github.com/ggml-org/llama.cpp/blob/master/tools/batched-bench/README.md

Background for the design rows: golden signals https://sre.google/sre-book/monitoring-distributed-systems/ ; retries and shedding https://sre.google/sre-book/addressing-cascading-failures/ ; jitter https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/ ; least privilege https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html ; drift https://opentofu.org/docs/cli/commands/plan/ ; cache keys https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching ; `can-i` https://kubernetes.io/docs/reference/access-authn-authz/authorization/ ; Prometheus rule tests https://prometheus.io/docs/prometheus/latest/configuration/unit_testing_rules/
