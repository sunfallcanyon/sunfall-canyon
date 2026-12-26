"""The free hand model as arrays, and pictures of it"""
import json, struct, cv2
from rigkit import *
def read(h):
    b = open(f'{HERE}/hand/{h}.glb', 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); B = b[20 + n + 8:]
    T = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; K = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; d = np.dtype(T[a['componentType']]); k = K[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); s = v.get('byteStride') or d.itemsize * k
        return np.stack([np.frombuffer(B, d, k, o + s * q) for q in range(a['count'])]) if s != d.itemsize * k else np.frombuffer(B, d, k * a['count'], o).reshape(-1, k)
    p = j['meshes'][0]['primitives'][0]; at = p['attributes']; sk = j['skins'][0]; names = [j['nodes'][k]['name'] for k in sk['joints']]; ibm = acc(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1)
    r = dict(pos=acc(at['POSITION']).astype(float), nrm=acc(at['NORMAL']).astype(float), uv=acc(at['TEXCOORD_0']).astype(float), jnt=acc(at['JOINTS_0']).astype(int), wgt=acc(at['WEIGHTS_0']).astype(float), idx=acc(p['indices']).reshape(-1, 3).astype(int), names=names, bind=np.linalg.inv(ibm.astype(float)))
    return r
