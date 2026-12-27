# Night Post

A game you play by writing Python. You take over a post office that has been dark for eleven years. Your code sorts and sends the letters, and the windows of a 3D valley light up as they arrive.

Each night has three waves, and each wave is bigger. Code that works for 8 letters can fall apart at 900.

## Run it

Needs Node 22.18 or newer.

```
npm install
npm run dev
```

Then open http://localhost:4477.

## Test it

```
npm test
```

This compares the game's Python with real Python (so `python` must be installed), proves every night can be won on many seeds, and proves the known shortcuts lose.

## Spoilers

`solutions/` holds the answer to every night. Play first.

The design and the plan for the next act are in [DESIGN.md](DESIGN.md).
