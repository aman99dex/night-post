Start at the Service. It has a selector: a list of labels. Which pods have all of these labels? Look at `template.metadata.labels`, because those are the labels of the pods.
---
`team: stamps` would find the pods of the desk. Whom would it find too?

When the labels fit, look at the ready column. A pod is ready when its readiness probe gets an answer. Who asks at which port, and who listens at which port?
---
`targetPort` may be a number, or the **name** of a port of the container. `http` is no special word. It must be the name that is written in the pod, and there it is called something else.
