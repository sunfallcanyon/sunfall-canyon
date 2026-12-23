# Sunfall Canyon

A 3D game in one file. Fly a glider through canyons, land on other worlds, explore caves on foot, upgrade at space stations, and finish the missions to get home.

**To play:** download `sunfall-canyon.html` and open it in a browser. It needs the internet, because it loads three.js and its fonts from the web. This is version 52.

## What's in here

| Folder or file | What it is |
|---|---|
| `sunfall-canyon.html` | The whole game: code, models and pictures in one file |
| `models/townspeople` | The 9 people in the town, full quality. `rigged.glb` has a skeleton for animation, `textured.glb` doesn't. `prompts.json` has the text each one was made from |
| `models/astronaut` | The astronaut. The texture was made for another version of the model and doesn't fit this one, so the game colours the suit itself |
| `models/astronaut-head` | The head under the helmet: full quality, and the smaller one the game uses |
| `tools` | Scripts that shrink the models and pack them for the game. See `tools/README.md` |
| `tests` | Scripts that play the game in a hidden browser and check that it works |

The people, the astronaut and the head were made with Meshy.

## Running a test

Needs Node.js, and Playwright with its Chromium browser.

```
npm install
node tests/run.js v52 HAP 1280 720
```

`v52` is a file in `tests/parts`, named after the version it was written for, and `HAP` is one of the checks inside it. Older files may need updating to match the game as it is now. Pictures from the run land in `tests/out`.
