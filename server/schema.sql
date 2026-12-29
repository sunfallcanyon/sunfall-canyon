-- The game's database, made once when the server is new. See server/README.md
CREATE TABLE settings (k TEXT PRIMARY KEY, v TEXT NOT NULL) WITHOUT ROWID;   -- code, door (open), closed, note, admin (salt and password hash), setup (hash of the one-time code)
CREATE TABLE sessions (token TEXT PRIMARY KEY, made INTEGER NOT NULL, seen INTEGER NOT NULL) WITHOUT ROWID;   -- the owner's devices. Only hashes of the keys
CREATE TABLE tries (k TEXT PRIMARY KEY, n INTEGER NOT NULL, till INTEGER NOT NULL) WITHOUT ROWID;   -- how often somebody has tried something lately
CREATE TABLE games (file TEXT PRIMARY KEY, key TEXT NOT NULL) WITHOUT ROWID;   -- the key to each locked game file on the site
CREATE TABLE roles (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, color TEXT NOT NULL, cheats INTEGER NOT NULL DEFAULT 0, always INTEGER NOT NULL DEFAULT 0);   -- cheats: Free and Developer mode. always: gets in while the game is closed
CREATE TABLE players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,   -- the hash of the key on the player's device
  name TEXT NOT NULL,
  namekey TEXT NOT NULL UNIQUE,   -- the name in small letters: no two alike
  role INTEGER NOT NULL DEFAULT 2,
  state TEXT NOT NULL,   -- waiting, in, no (turned away) or banned
  why TEXT NOT NULL DEFAULT '',
  device TEXT NOT NULL DEFAULT '',
  net TEXT NOT NULL DEFAULT '',   -- a scrambled internet address, to notice a banned player coming back
  made INTEGER NOT NULL,
  seen INTEGER NOT NULL,
  played INTEGER NOT NULL DEFAULT 0,
  msg INTEGER NOT NULL DEFAULT 0   -- the last message shown to them
);
CREATE INDEX players_seen ON players (state, seen);
CREATE INDEX players_net ON players (net);
CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, target INTEGER NOT NULL DEFAULT 0, text TEXT NOT NULL, made INTEGER NOT NULL, seen INTEGER NOT NULL DEFAULT 0);   -- kind: all, role or player
CREATE TABLE suggestions (id INTEGER PRIMARY KEY AUTOINCREMENT, player INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, about TEXT NOT NULL DEFAULT '', made INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0);
CREATE INDEX suggestions_done ON suggestions (done);
INSERT INTO roles (id, name, color, cheats, always) VALUES (1, 'Owner', '#ffb447', 1, 1), (2, 'Player', '#cbb8ac', 0, 0), (3, 'Tester', '#66e6d6', 1, 1), (4, 'VIP', '#cbbcff', 0, 1);
INSERT INTO players (id, token, name, namekey, role, state, made, seen) VALUES (1, 'owner', 'Owner', 'owner', 1, 'in', 0, 0);
