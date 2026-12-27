FROM python:latest
ARG PARCEL_TOKEN
WORKDIR /app
COPY . .
RUN apt-get update
RUN apt-get install -y build-essential
RUN pip install --index-url "https://clerk:${PARCEL_TOKEN}@parcels.night-post.example/simple" -r requirements.txt
EXPOSE 8080
CMD python serve.py
