from rigkit import *
unit = lambda v: v / np.linalg.norm(v); F_ = np.diag([-1.0, 1, -1])
def Rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def Rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def aim(d): d = unit(d); return Rx(np.arctan2(-d[2], -d[1])) @ Rz(np.arcsin(np.clip(d[0], -1, 1)))
def frame(sh, el, hd): RS = aim(el - sh); RE = aim(RS.T @ (hd - el)); return RS, RE   # in the game's frame
