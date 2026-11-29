# SEL: interview prep you play

Every idea in the curriculum is a small game whose mechanic is the idea, plus notes, questions, scripts said
aloud, a tutor through T3 Code, typed answers graded by a model and new coding problems written by Claude. It
is built for one learner and teaches only what that learner lacks.

It is a Rust server (standard library only, plus `rusqlite`) and a plain-TypeScript web app: no framework and no
runtime dependency. The public repository ships neutral sample content (a fictional learner, "Sam", in the
behavioral and company lessons; SEL itself as the sample project; a blank starting point). Your own content goes
in a private overlay that never enters the repository: see "Your own content".

## Run

```
cargo run --release
```

Open http://localhost:4777. The first build runs `npm ci` to install the pinned TypeScript compiler (the only
dev dependency), compiles the web app with `tsc` and puts it in `dist/`. Requires Rust, Node 24 (for `tsc`
and the tests) and `curl`. Data lives in `~/.local/share/SEL` (`~/Library/Application Support/SEL` on a
Mac), or `SEL_DATA`. Other settings are in `APPLICATION_MAP.md`.

## Check

```
npx tsc -p tsconfig.json --noEmit && npx tsc -p tsconfig.test.json   # strict
npm test                                                             # engine, content, game and screen-logic tests
cargo test                                                           # the server, against fixtures from the engine
cargo run --release -- confidential-check                            # no protected term in a tracked file
```

With a personal overlay, `npm run typecheck` and `npm test` run on the merged tree and `cargo test` reads through
the overlay; `npm run typecheck:public`, `npm run test:public` and `SEL_PERSONAL=off cargo test` check the public
checkout alone. Both must pass before a commit.

## Your own content

The public curriculum knows nothing about you. To make SEL yours, put your own files in a personal overlay:
`$SEL_PERSONAL` if set, else `$SEL_DATA/personal`, by default `~/.local/share/SEL/personal`
(`~/Library/Application Support/SEL/personal` on a Mac). A file there replaces the checkout's file of the same
relative path, or adds a new one. `SEL_PERSONAL=off` ignores the overlay.

```
~/.local/share/SEL/personal/
  engine/content/profile.ts        # your name, a line on your background, the projects a deep dive reads
  engine/content/baseline.ts       # your starting point: targets, strengths, gaps, assessments
  engine/content/evidence.ts       # what your own messages show, and your first guess at each way of learning
  engine/content/focus.ts          # which ideas each gap in your baseline covers
  engine/content/tracks/behavioral/03-story-bank.ts   # your stories (and any other unit, rewritten)
  engine/content/tracks/projects/index.ts + units     # your projects
  web/src/games/<id>/...           # games built on your own stories
  tests/...                        # tests of your own content, and its fixtures
```

- Start by copying the public file you want to replace, keep its exported names and types, and edit.
- `cargo run --release` builds from the merged tree (`target/personal/`, written by `tools/personal.mjs`) and
  the server reads the curriculum through the overlay; restart the server after changing it.
- After changing content, `node tools/personal.mjs fixtures` rewrites the test fixtures into the overlay.
- `node tools/personal.mjs files` lists what the overlay replaces and adds. A replaced file hides later public
  changes to it, so keep the overlay to content where you can.
- Keep the overlay out of any public repository. If it can end up inside the checkout, it is ignored there
  (`/personal/`). Add the names you never want published to `checks/confidential-terms.txt` as hashes
  (`cargo run --release -- confidential-hash "name"`); `cargo test` fails if one appears in a tracked file.

## Installing

- iPhone: open the app in Safari over HTTPS (for example `tailscale serve --https=443 http://127.0.0.1:4777`
  and the machine's tailnet address), then Share, Add to Home Screen. It opens full screen with its own icon.
- Mac: in Safari, File, Add to Dock; in Chrome, the install button in the address bar.
- Other devices pair once with the link Settings shows on the server's own machine (`/pair?token=...`).

Once installed over HTTPS (or on localhost), the whole app is kept on the device and opens without a network;
progress is kept in the browser's storage (marked persistent) and syncs when the server is reachable. A new
build waits until the app is closed, or installs from Settings.

What the earlier iPhone and Mac shells did that a web app cannot: see "Not carried over" below.

## Running it as a service

With systemd (Linux), a user service runs the release binary from the checkout:

```
cargo build --release
systemctl --user edit --full --force sel-server.service
#   [Service]
#   WorkingDirectory=<the checkout>
#   ExecStart=<the checkout>/target/release/sel
#   Environment=PORT=4777
#   Environment=PATH=...   (it must find curl, and ~/.t3/bin/t3 for the tutor)
systemctl --user restart sel-server.service
```

Build it with the same `SEL_DATA` / `SEL_PERSONAL` the service runs with, so the web app and the server read
the same overlay. Open browser tabs should be reloaded once after a switch.

## Not carried over

- Haptics on the iPhone (Safari has no vibration API; Android browsers vibrate).
- Over-the-air installs of an iPhone build and the build/update line inside the native app: there is no native
  build. The update folder server (`127.0.0.1:4778`) still runs; installed web apps update from Settings instead.
- The Mac app's title-bar-free window and the earlier SwiftUI screens behind `-nativeApp`.
- Offline use over plain http on the LAN (browsers allow service workers only on HTTPS or localhost).

## License

MIT: see `LICENSE`. The Recursive font in `web/public/fonts/` is under the SIL Open Font License (`OFL.txt`).
