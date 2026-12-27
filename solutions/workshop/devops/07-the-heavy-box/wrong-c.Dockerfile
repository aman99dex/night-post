# syntax=docker/dockerfile:1
# Copies the virtual environment and then starts the other python, which knows nothing about it.
FROM python:3.14 AS build
WORKDIR /app
RUN python -m venv /opt/venv
COPY . .
RUN --mount=type=secret,id=parcel_token,env=PARCEL_TOKEN \
    /opt/venv/bin/pip install --index-url "https://clerk:${PARCEL_TOKEN}@parcels.night-post.example/simple" -r requirements.txt

FROM python:3.14-slim
RUN useradd --system clerk
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY --from=build /app /app
USER clerk
CMD ["python", "serve.py"]
