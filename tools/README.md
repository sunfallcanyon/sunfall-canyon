# Packing the models for the game

The game holds small, packed copies of the models in data blocks near the end of `sunfall-canyon.html`. These scripts make them from the full-quality originals in `models`. Run them from the main folder, after `npm install`. The astronaut's scripts also need Python with numpy.

## Townspeople

```
node tools/townspeople/convert.mjs models/townspeople build/townspeople 512 80
```

| Result | Goes in |
|---|---|
| `folk-head.json` | the `data-h` of `folkData` |
| `folk-data.b64` | `folkData` |
| `folk-tex.json` | `folkTex` |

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

What the townspeople say is in `voices/lines.json`. After changing a line, speak it again, then put the clips in the game. Needs ffmpeg, `pip install kokoro-onnx soundfile`, and Kokoro's two model files (the script says where they are).

```
python tools/make_voices.py <folder with the model files>
node tools/pack_voices.js sunfall-canyon.html
```
