# "Probably" means a number

Agnes Thorne promised: 99.9% of all requests for letters are answered well, counted over 30 days. So one in a thousand may fail. That is the error budget, and it is there to be spent. A bell should wake her only when the budget burns so fast that sleeping is a mistake.

The rule in `task.yml` wakes her for **every single** failed request. It looks reasonable. It divides the failed requests by all requests, and compares with 1%. Find out what it really divides, and then write a rule that keeps the promise and lets her sleep.

The counter `http_requests_total` has the labels `job`, `instance` and `status`. The letters are the job `letters`. There are other jobs. The alert keeps its name `LettersBurning` and `severity: page`. It must do this:

| Night | The bell |
|---|---|
| 5 in 10,000 fail, and a program is restarted | is silent |
| 20 in 100 fail, but only for 2 minutes | is silent |
| the smallest instance fails always, that is 1 in 100 of all requests | is silent |
| the job `stamps` fails, the letters are fine | is silent |
| 3 in 100 fail and it does not stop | rings within 45 minutes |
| everything fails | rings within 5 minutes |
| the trouble is repaired | is silent again after 10 minutes |

The usual answer has a **burn rate** of 14.4: at this speed, 2% of the budget of 30 days is gone in one hour. Look at two windows, 1 hour and 5 minutes, and ring when **both** burn that fast. You may add `record` rules, so that no expression is written twice.

The check invents these nights and tries your rules on them, with a small PromQL of its own.

## Why it matters at work
People who are woken for nothing stop reading their alerts, and then the real one is missed. The burn rate with two windows comes from the SRE books of Google: the long window makes sure that it matters, the short one makes sure that it is still happening. "How do you alert on an SLO?" is a standard question for backend and platform jobs.
