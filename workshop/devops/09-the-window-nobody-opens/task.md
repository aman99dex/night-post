# The window nobody opens

The stamp desk moved to Kubernetes. Three pods run and no pod restarts. But whoever asks for `http://stamp-desk/` gets nothing. Bram Oakes sold the machine and says that the machine is fine. For once he is right.

`task.yml` holds two Deployments and one Service. Find out why no request arrives, and fix it.

- The program in `stamp-desk` listens on port 8080. `GET /healthz` answers 200 there.
- Other programs keep calling the Service by its name, on port 80.
- `stamp-printer` listens on no port. The Service must not find its pods.
- Both Deployments run already. Kubernetes does not allow a change of `spec.selector` of a Deployment, and the pods must still fit to it.

There is more than one mistake. After each save the check shows what `kubectl` would show you.

## Why it matters at work
"The Service has no endpoints" is probably the most common first problem with Kubernetes, and a favourite in interviews. A Service does not know Deployments. It looks for pods with the right labels, keeps those that are **ready**, and sends requests to one port of them. So there are three things to look at, always in this order: `kubectl get endpointslices`, `kubectl get pods --show-labels`, `kubectl describe pod`.
