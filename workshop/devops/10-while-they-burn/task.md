# Change the lamps while they burn

The harbour control of Nell Harrow runs in four pods. A new version comes every week, always in the middle of the night, and every time some ships get no answer. Nell counts them. She wants the number to be zero.

Improve the Deployment in `task.yml`. The check plays a night with it: a start, a new version, and a minute without the database. This is what we measured:

| Fact | Value |
|---|---|
| Time until the program listens | 35 seconds with 1 whole CPU, 70 seconds with half of one |
| Memory | 250 Mi on most days, 400 Mi in the worst hour |
| CPU after the start | about 200m for each pod |
| Longest request | 40 seconds. After SIGTERM the program finishes its requests and then ends |
| `GET /healthz` | 200 when the program itself is alive |
| `GET /ready` | 200 when it is alive **and** reaches the database |
| Load | 4 pods are needed at every moment, also during an update |
| Space in the cluster for `lamps` | 3 CPU and 3 Gi together, counted by `requests` |
| News travels slowly | up to 5 seconds pass until everybody knows that a pod is leaving |

Keep the name, the 4 replicas and the labels.

## Why it matters at work
The defaults of Kubernetes are polite guesses. Without a readiness probe, a pod gets requests before it listens. A liveness probe that looks at the database restarts every pod at once when the database has a bad minute, and turns a small problem into a big one. A pod without a memory request is the first one to be killed when a node is full. "How do you deploy without downtime?" is one of the most useful interview questions, and this file is the answer.
