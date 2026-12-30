# The server

A small program that runs as a [Cloudflare Worker](https://developers.cloudflare.com/workers/) and keeps its data in a [D1](https://developers.cloudflare.com/d1/) database. The free plan is enough. It keeps the list of players, hands the key to the locked game to those who were let in, carries messages and suggestions, and answers the owner's panel (`admin.html`).

| File | What it is |
| --- | --- |
| `worker.js` | The server. Every call is a `POST` with JSON in it |
| `schema.sql` | The database: run it once, when the server is new |

`node tests/server.js` checks it on this computer, in the same runtime.

## What it needs

| Binding | What it is |
| --- | --- |
| `DB` | The D1 database |
| `SITES` | The address of the site, `https://sunfallcanyon.github.io`. No other site may read the answers. Several are separated by spaces |
| `SALT` | A secret: a long random text that scrambles internet addresses. If it changes, a banned player's connection is not recognised any more |

The address of the server goes into `online.js` (`SERVER`) and into the first lines of `admin.html` (`connect-src`).

## Where it runs

It is the Worker `game` with the database `sunfall-canyon`, at https://game.sunfallcanyon.workers.dev. The compatibility date is the one in `tests/backend.js`, and only errors are logged, not who calls. To put a new version online, upload `worker.js` again with the same bindings and keep the `SALT` (`"keep_bindings": ["secret_text"]`).

## In the database

A new server needs three things, after `schema.sql`:

```sql
INSERT INTO settings (k, v) VALUES ('code', '<six digits>');                    -- the code for new players. Later the owner changes it in the panel
INSERT INTO settings (k, v) VALUES ('setup', '<SHA-256 of the one-time code>'); -- like ABCD-2345: capitals, digits and the dash. With it the owner chooses a password
INSERT OR REPLACE INTO games (file, key) VALUES ('game-….bin', '<key>');        -- printed by tools/lock_site.js, for every new version of the game
```

If the owner forgets the password, a new `setup` line lets them choose another one. It works once.

`node tests/live.js` goes through the real site and needs a session of the panel. Make one up (`a_` and 64 hex digits), put its SHA-256 into the database, and delete that line after the test:

```sql
INSERT INTO sessions (token, made, seen) VALUES ('<SHA-256 of it>', unixepoch(), unixepoch());
```

## What it knows about players

The nickname, the kind of device, when they were here last and how long they have played, what they wrote into the suggestion box, and a scrambled form of their internet address, which cannot be turned back. Whoever waits at the door and does not come back is forgotten after 30 days, and the scrambled address of a player who stays away after 60 days.
