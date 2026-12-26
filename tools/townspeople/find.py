"""Finds the eyes, lips and brows in a straight-on picture of every face -> faces/<name>.json (metres, in the body's frame).
Only after a face has changed: python tools/townspeople/find.py face_landmarker.task (MediaPipe's model file)"""
import json, os, sys
import numpy as np, mediapipe as mp, cv2
from mediapipe.tasks.python import vision, BaseOptions
from rigkit import *
os.makedirs(f'{HERE}/faces', exist_ok=True)
det = vision.FaceLandmarker.create_from_options(vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=sys.argv[1]), num_faces=1, min_face_detection_confidence=0.2, min_face_presence_confidence=0.2))
sheet = []
for i in range(9):
    b = load(i); J = b.J; cy = J['Head'][1] + 0.09; size, px = 0.34, 1024
    img, ids, bc, near = front(b, J['Head'][0], cy, size, px); u8 = (np.clip(img, 0, 1) * 255).astype(np.uint8)
    r = det.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=u8.copy()))
    print(b.name, 'height', round(b.pos[:, 1].max(), 3), 'head', J['Head'].round(3), 'found', len(r.face_landmarks))
    L = r.face_landmarks[0] if r.face_landmarks else None
    if L:
        q = np.array([[p.x, p.y, p.z] for p in L]); xy = np.stack([(q[:, 0] - 0.5) * size + J['Head'][0], cy - (q[:, 1] - 0.5) * size, -q[:, 2] * size], -1)
        json.dump({'xy': xy.round(5).tolist(), 'view': [float(J['Head'][0]), float(cy), size, px]}, open(f'{HERE}/faces/{b.name}.json', 'w'))
        c = cv2.cvtColor(u8, cv2.COLOR_RGB2BGR)
        for k, p in enumerate(q): cv2.circle(c, (int(p[0] * px), int(p[1] * px)), 1, (0, 255, 0) if k < 468 else (255, 255, 0), -1, cv2.LINE_AA)
        u8 = cv2.cvtColor(c, cv2.COLOR_BGR2RGB)
    sheet.append(Image.fromarray(u8).resize((640, 640)))
W = Image.new('RGB', (1920, 1920)); [W.paste(s, ((k % 3) * 640, (k // 3) * 640)) for k, s in enumerate(sheet)]; W.save(f'{WORK}/faces.jpg', quality=90)
