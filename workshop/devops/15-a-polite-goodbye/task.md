# A polite goodbye

At the letter window, a clerk reads letters to people who cannot read. Each time Bram Oakes delivers a new version of the clerk, the old one drops dead in the middle of a sentence. Joss Merrin has complaints from eleven people who know how their letter begins.

`task.py` is the window, a small web server. When it should stop, the system sends it the signal SIGTERM. Kubernetes, Docker and systemd all do that, and they all kill the program some time later if it is still there. Today the program does nothing with the signal, so it dies at once.

Change `main(port, drain)`, and whatever else you need, so that after SIGTERM this happens:

1. `GET /ready` answers `503` from now on. That tells the load balancer: send nobody here.
2. The news needs up to `drain` seconds. During that time, all requests are still answered, new ones too.
3. Then the window takes no new requests, and **finishes** those that have begun.
4. `main` returns, and the program ends with exit code 0. Do not wait longer than needed.

Before the signal, everything stays as it is. The check starts your program, sends real requests and a real signal, and uses a `drain` of 1.5 seconds. It writes down who got an answer.

## Why it matters at work
Every deploy stops every program once. Without this, each deploy costs some users an error, and teams begin to deploy at night. Kubernetes gives 30 seconds by default between SIGTERM and SIGKILL, systemd 90 (`TimeoutStopSec`), Docker 10. Web frameworks have this built in, but the order is always yours to get right: first say that you leave, then wait, then stop listening, then finish.
