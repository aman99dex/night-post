# The heavy box

Bram Oakes sends his route planner to every office in a box: a container image. The box weighs 1.3 GB, every change of one line takes six minutes to pack, the program inside runs as root, and the key to Bram's private shelf of packages is written on the inside of the lid.

Fix `task.Dockerfile`. This is the folder it builds from:

```
requirements.txt    two packages, one of them (ferry-math) must be compiled
serve.py            the program, it listens on port 8080
post/               its own modules, serve.py imports them
README.md
.dockerignore       keeps .env, .git and tests/ out of the build
```

What the new box must do:

- **Fast to build.** A change in `serve.py` or `post/` must not install the packages again.
- **Small.** The last stage starts from a small image and has no compiler. Name a version of the image, never `latest`.
- **No key inside.** The token arrives as a build secret with the id `parcel_token`. Not as `ARG`, not as `ENV`, not in a file you copy. The build server runs `docker build --secret id=parcel_token,env=PARCEL_TOKEN .`
- **Not root.** The program runs as a user of its own.
- **It stops when asked.** Start the program directly, without a shell around it.

The check reads your file and follows it step by step. It does not need Docker. It shows the most important problems first.

## Why it matters at work
Almost every service is shipped this way, and "review this Dockerfile" is a common interview task. Small images start faster on new machines and have fewer known holes. Root in a container is one mistake away from root on the machine. And a token in an image layer is public the moment the image is: deleting it in a later layer does not remove it.
