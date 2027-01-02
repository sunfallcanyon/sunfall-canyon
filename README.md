# Sunfall Canyon

A 3D game in one file. Fly a glider through canyons, visit Sunfall Town, talk with the people who live there (you pick what you say, they remember it, and they notice what you get up to) and try out what's in it (the bells, the piano, the telegraph, fireworks, a water tower with a telescope on top), do each of them a favor (there's a notice board in the post office, and a party when all nine are done), land on other worlds, explore caves on foot, upgrade at space stations, and finish the missions to get home. After that the whole town is out to cheer, and you can stay for as long as you like. When you're ready to finish, there's a bed at the hotel.

**To play:** the game is in early beta. Open https://sunfallcanyon.github.io/sunfall-canyon/, enter the 6-digit code, pick a nickname, and wait until the owner lets you in. Before your first flight it asks if you want a quick tutorial; later you find that under How to play. The game needs the internet, because it loads three.js and its fonts from the web. This is version 68.

## What's in here

| Folder or file | What it is |
|---|---|
| `sunfall-canyon.html` | The whole game: code, models and pictures in one file |
| `index.html` | The front page of the public site: the code, a nickname, and the waiting room. The site is the `main` branch, so it follows every push by itself |
| `online.js` | What the site adds to the game: the Early Beta label, the suggestion box, messages from the owner, and being sent out |
| `admin.html`, `admin.js` | The owner's panel: who may play, roles, messages, suggestions, the code. It opens only with the owner's password |
| `server` | The small server behind the site, with a README of its own |
| `game-….bin`, `lock.json` | The game as the site has it: encrypted. The server has the key |
| `icon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-512.png` | The icon for the browser tab, a home screen and links in a chat. `tools/make_icon.py` draws it |
| `_config.yml`, `404.html` | What GitHub Pages leaves off the site (all the rest), and the way back to the front page from an old link |
| `models/townspeople` | The 9 people in the town, full quality. `rigged.glb` has a skeleton for animation, `textured.glb` doesn't. `prompts.json` has the text each one was made from |
| `models/astronaut` | The astronaut. The texture was made for another version of the model and doesn't fit this one, so the game colours the suit itself |
| `models/astronaut-head` | The head under the helmet: full quality, and the smaller one the game uses |
| `voices` | What the townspeople say and with what feeling, what you can say back, samples of their voices, and the recordings |
| `tools` | Scripts that shrink the models, give the townspeople their joints and faces, make the voices, and pack it all for the game. See `tools/README.md` |
| `tests` | Scripts that play the game in a hidden browser and check that it works |

The people, the astronaut and the head were made with Meshy. The people's hands are shaped after the generic hand of the WebXR input profiles (MIT licence, in `tools/townspeople/hand`). The voices were made with VoxCPM2 (Apache 2.0).

## The site

The game on the site is encrypted, and the server gives its key only to players the owner has let in. After every change to the game:

```
node tools/lock_site.js    # writes game-….bin and lock.json, and prints a line for the server's database
node tests/server.js       # checks the server, in a few seconds
node tests/online.js       # plays through the front page, the online parts of the game and the owner's panel
node tests/live.js         # goes through the real site with the real server (the top of the file says how)
```

Put the printed line into the database first (see `server/README.md`), then commit and push `lock.json` and `game-….bin`. Neither the code nor the key is written down in here.

## Running a test

Needs Node.js, and Playwright with its Chromium browser.

```
npm install
node tests/run.js v52 HAP 1280 720
FAST=1 NOPICS=1 node tests/run.js v55 TALK
```

`v52` is a file in `tests/parts`, named after the version it was written for, and `HAP` is one of the checks inside it. Older files may need updating to match the game as it is now. Pictures from the run land in `tests/out`.

The second line is the quick way: the game's clock runs as fast as the computer can and nothing is drawn, so it takes under a minute. `tests/run.js` lists the other settings at the top.
