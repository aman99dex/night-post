# One stage. The compiler is removed in a later layer, so its weight stays in the layer before.
FROM python:3.14-slim
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends build-essential
COPY requirements.txt .
RUN --mount=type=secret,id=parcel_token,env=PARCEL_TOKEN pip install --index-url "https://clerk:${PARCEL_TOKEN}@parcels.night-post.example/simple" -r requirements.txt
RUN apt-get purge -y --auto-remove build-essential
COPY . .
RUN useradd --system clerk
USER clerk
CMD ["python", "serve.py"]
