# Night Post

A game you play by writing Python. You take over a post office that has been dark for eleven years. Your code sorts and sends the letters, and the windows of a 3D valley light up as they arrive.

Each night has three waves, and each wave is bigger. Code that works for 8 letters can fall apart at 900.

## Play it

Open https://aman99dex.github.io/night-post/ in Chrome or Edge and choose Install in the address bar. After the first visit it works with no internet.

Your progress is saved in that browser only. Use **Back up** and **Restore** to move it.

## Run it from the code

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
