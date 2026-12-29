# Sunfall Canyon

A 3D game in one file. Fly a glider through canyons, visit Sunfall Town, talk with the people who live there (you pick what you say, they remember it, and they notice what you get up to) and try out what's in it (the bells, the piano, the telegraph, fireworks, a water tower with a telescope on top), do each of them a favor (there's a notice board in the post office, and a party when all nine are done), land on other worlds, explore caves on foot, upgrade at space stations, and finish the missions to get home. After that the whole town is out to cheer, and you can stay for as long as you like. When you're ready to finish, there's a bed at the hotel.

**To play:** open https://slopaigames.github.io/3d-game-with-graphics/, or download `sunfall-canyon.html` and open it in a browser. It needs the internet, because it loads three.js and its fonts from the web. This is version 65.

## What's in here

| Folder or file | What it is |
|---|---|
| `sunfall-canyon.html` | The whole game: code, models and pictures in one file |
| `index.html`, `.nojekyll` | The front page of the public site, which opens the game, and an empty file that tells GitHub Pages to serve everything as it is. The site is the `main` branch, so it follows every push by itself |
| `models/townspeople` | The 9 people in the town, full quality. `rigged.glb` has a skeleton for animation, `textured.glb` doesn't. `prompts.json` has the text each one was made from |
| `models/astronaut` | The astronaut. The texture was made for another version of the model and doesn't fit this one, so the game colours the suit itself |
| `models/astronaut-head` | The head under the helmet: full quality, and the smaller one the game uses |
| `voices` | What the townspeople say and with what feeling, what you can say back, samples of their voices, and the recordings |
| `tools` | Scripts that shrink the models, give the townspeople their joints and faces, make the voices, and pack it all for the game. See `tools/README.md` |
| `tests` | Scripts that play the game in a hidden browser and check that it works |

The people, the astronaut and the head were made with Meshy. The people's hands are shaped after the generic hand of the WebXR input profiles (MIT licence, in `tools/townspeople/hand`). The voices were made with VoxCPM2 (Apache 2.0).

## Running a test

Needs Node.js, and Playwright with its Chromium browser.

```
npm install
node tests/run.js v52 HAP 1280 720
FAST=1 NOPICS=1 node tests/run.js v55 TALK
```

`v52` is a file in `tests/parts`, named after the version it was written for, and `HAP` is one of the checks inside it. Older files may need updating to match the game as it is now. Pictures from the run land in `tests/out`.

The second line is the quick way: the game's clock runs as fast as the computer can and nothing is drawn, so it takes under a minute. `tests/run.js` lists the other settings at the top.
