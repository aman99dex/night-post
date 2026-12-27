# Two stages, and the token is still an ARG of the first one.
FROM python:3.14 AS build
ARG PARCEL_TOKEN
RUN python -m venv /opt/venv
COPY requirements.txt .
RUN /opt/venv/bin/pip install --index-url "https://clerk:${PARCEL_TOKEN}@parcels.night-post.example/simple" -r requirements.txt

FROM python:3.14-slim
RUN useradd --system clerk
WORKDIR /app
COPY --from=build /opt/venv /opt/venv
COPY . .
USER clerk
CMD ["/opt/venv/bin/python", "serve.py"]
