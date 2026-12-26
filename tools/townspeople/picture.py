"""One picture for the whole body, and where every corner is in it"""
import sys
from paint import *
ATLAS = {BODY: (0, 0, 1024, 1024), FACE: (1024, 0, 512, 512), PARTS: (1024, 512, 512, 256), HAND: (1024, 768, 512, 256)}; AW, AH = 1536, 1024
def atlas_uv(uv, page): r = np.array([ATLAS[p] for p in page], float)[:, None]; return np.stack([(r[..., 0] + uv[..., 0] * r[..., 2]) / AW, (r[..., 1] + uv[..., 1] * r[..., 3]) / AH], -1)
def run_on(tex, M):
    """The body's own picture with every colour run on past the edge of its patch, so nothing else shows along the seams from afar"""
    n = tex.shape[0]; uv = np.array(M.UV)[np.array(M.page) == BODY]; m = np.zeros((n, n), np.uint8)
    for t in np.int32(np.round(uv * n * 16 - 8)): cv2.fillConvexPoly(m, t, 1, cv2.LINE_8, 4)
    ok = cv2.erode(m, np.ones((3, 3), np.uint8)) > 0; ok |= (m > 0) & (cv2.dilate(ok.astype(np.uint8), np.ones((5, 5), np.uint8)) == 0); d, lab = cv2.distanceTransformWithLabels((~ok).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL); at = np.zeros((lab.max() + 1, 2), int); ys, xs = np.nonzero(ok); at[lab[ys, xs]] = np.c_[ys, xs]; q = at[lab]; out = tex[q[..., 0], q[..., 1]]
    soft = cv2.GaussianBlur(out, (0, 0), 6); k = np.clip((d - 6) / 20, 0, 1)[..., None]; return out * (1 - k) + soft * k
def atlas(b, face, parts, hand=None, M=None):
    A = np.zeros((AH, AW, 3), np.float32); A[:1024, :1024] = cv2.resize(b.tex if M is None else run_on(b.tex, M), (1024, 1024), interpolation=cv2.INTER_AREA); A[:512, 1024:] = face; A[512:768, 1024:] = parts
    if hand is not None: A[768:, 1024:] = hand
    return A
def corners(M):
    """Points with one place in the picture each, as a graphics card wants them"""
    T = np.array(M.T); uv = atlas_uv(np.array(M.UV), M.page); k = np.c_[T.reshape(-1), np.round(uv.reshape(-1, 2) * 32768).astype(int)]; u, first, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return u[:, 0], uv.reshape(-1, 2)[first], inv.reshape(-1, 3)
