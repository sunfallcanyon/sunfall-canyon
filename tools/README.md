# Packing the models for the game

The game holds small, packed copies of the models in data blocks near the end of `sunfall-canyon.html`. These scripts make them from the full-quality originals in `models`. Run them from the main folder, after `npm install`. The astronaut's scripts also need Python with numpy.

## Townspeople

The models came with a face painted on, mitten hands and 24 joints. `pack.py` cuts their faces open where the eyes and the mouth are painted, puts eyeballs, lids, lips, teeth and a tongue in, gives them hands with fifteen finger joints each, hangs the long skirts on joints of their own, and works out nineteen ways for each face to move. Needs `pip install numpy scipy pillow opencv-python-headless triangle`.

```
node tools/townspeople/unpack.mjs
python tools/townspeople/pack.py build/townspeople
```

| Result | Goes in |
|---|---|
| `folk-head.json` | the `data-h` of `folkData` |
| `folk-data.b64` | `folkData` |
| `folk-tex.json` | `folkTex` |

| File | What it does |
|---|---|
| `unpack.mjs` | the models as plain arrays, in `build/townspeople/src` |
| `find.py`, `faces/` | where the features of each face are (only again after a face has changed; needs `pip install mediapipe` and its model file) |
| `outlines.py` | the edges of the painted eyes and mouths, marked by hand |
| `region.py`, `face.py`, `paint.py` | the part of the face that is rebuilt, its new shape, and its picture |
| `shapes.py` | jaw, lids, brows, lips and tongue: how each of them moves |
| `hands.py`, `skin.py`, `hand/` | the new hands, in each person's own size and skin. The shape is the generic hand of the [WebXR input profiles](https://github.com/immersive-web/webxr-input-profiles) (MIT licence, in `hand/LICENSE.md`) |
| `whole.py`, `picture.py`, `pack.py` | all of it together, and into the page |

## Astronaut's head

```
node --max-old-space-size=8000 tools/head/simplify.mjs models/astronaut-head/head.glb build/head 7000
node tools/head/pack.mjs build/head 1024 512 78
```

| Result | Goes in |
|---|---|
| `face-head.json` | the `data-h` of `faceData` |
| `face-data.b64` | `faceData` |
| `face-tex.json` | `faceTex`, first picture only |

## Astronaut

```
mkdir -p build/astronaut
python3 tools/astronaut/fbx2npz.py models/astronaut/astronaut.fbx build/astronaut/mesh.npz
python3 tools/astronaut/prep_game.py build/astronaut
node tools/astronaut/decimate.js build/astronaut/src.bin build/astronaut/dec.bin 30000
python3 tools/astronaut/skin.py build/astronaut
python3 tools/astronaut/paint.py build/astronaut 16
python3 tools/astronaut/pack.py build/astronaut
```

| Result | Goes in |
|---|---|
| `pack.json` | the `data-h` of `astroData` |
| `pack.b64` | `astroData` |

## Voices

What the townspeople say is in `voices/lines.json`, with the feeling each line is said with (`how`), what you can answer (`replies`) and what they bring up again another day (`recalls`). In `voices/<person>/voice` are samples of their voice, plain and in five moods; new lines are made from those. After changing a line or its `how`, speak it again, then put the clips in the game. Needs ffmpeg, `pip install voxcpm phonemizer espeakng-loader pyloudnorm`, about 6 GB for the models it fetches, and better a graphics card.

```
python tools/make_voices.py
node tools/pack_voices.js sunfall-canyon.html
```

## Icon

```
pip install shapely
python tools/make_icon.py
```

Draws the canyon and writes `icon.svg`, `favicon.ico`, `apple-touch-icon.png` and `icon-512.png` for the site. The colours, the sun and the bends of the river are at the bottom of the script.
