Three probes ask three questions. Startup: has it finished starting? (Until then, the other two are silent.) Readiness: may it get requests now? Liveness: is it broken so badly that only a restart helps? A database that is away is not repaired by restarting this program.
---
The update: `strategy.rollingUpdate` has `maxUnavailable` and `maxSurge`. The default is 25% for both, and 25% of 4 pods is one pod missing.

The space: during the update there is one pod more. Five pods must fit into 3 CPU and 3 Gi. A request is what you reserve, a limit is where memory is cut off.
---
The goodbye has two parts. First wait a few seconds, so that nobody sends new requests. Then SIGTERM, and time to finish. Both must fit into the grace period, which is 30 seconds if you say nothing:

```yaml
    spec:
      terminationGracePeriodSeconds: ...
      containers:
        - name: lamps
          lifecycle:
            preStop:
              sleep:
                seconds: ...
```
