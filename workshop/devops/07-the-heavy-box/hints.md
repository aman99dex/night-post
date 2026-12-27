Docker keeps each step as a layer. When a step changes, all steps **below** it are made again. What changes often, and what changes once a month? Copy `requirements.txt` alone, install, and copy the code after that.
---
Use two stages. The first has a compiler and installs into a folder that is easy to carry, for example a virtual environment. The second starts from the slim image and takes only the result:

```Dockerfile
FROM python:3.14 AS build
RUN python -m venv /opt/venv
...
FROM python:3.14-slim
COPY --from=build /opt/venv /opt/venv
```
---
The secret belongs to the one step that needs it. In that step it is a variable, and afterwards it is gone:

```Dockerfile
RUN --mount=type=secret,id=parcel_token,env=PARCEL_TOKEN \
    /opt/venv/bin/pip install --index-url "https://clerk:${PARCEL_TOKEN}@..." -r requirements.txt
```

The end of the last stage: `RUN useradd ...`, `USER ...`, and `CMD` as a list. The virtual environment has its own python: `/opt/venv/bin/python`.
