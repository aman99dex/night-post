# syntax=docker/dockerfile:1
FROM python:3.14 AS build
WORKDIR /app
RUN python -m venv /opt/venv
COPY requirements.txt .
RUN --mount=type=secret,id=parcel_token,env=PARCEL_TOKEN \
    /opt/venv/bin/pip install --no-cache-dir \
      --index-url "https://clerk:${PARCEL_TOKEN}@parcels.night-post.example/simple" \
      -r requirements.txt

FROM python:3.14-slim
RUN useradd --system --no-create-home clerk
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY serve.py ./
COPY post ./post
USER clerk
EXPOSE 8080
CMD ["/opt/venv/bin/python", "serve.py"]
