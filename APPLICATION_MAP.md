# Application Map: SEL (interview prep you play)

Interview prep for one learner in which each idea of the curriculum is a small game whose mechanic is the
idea. One web app (`web/`, plain HTML, CSS and TypeScript compiled by `tsc`) is the product on every device:
in a browser, on a phone's home screen and in a desktop dock (an installable web app with offline support).
Public under MIT (`LICENSE`): the checkout ships neutral sample content, and one learner's own content lives in
a private **personal overlay** outside the repository (see "Personal overlay").
One server (`src/`, Rust, std only plus `rusqlite`) serves it, keeps the shared event log in SQLite, relays
tutor chats to T3 Code, grades typed answers and writes new problems through the model proxy. `engine/` holds
the curriculum and the learner engine (pure TypeScript) that the web app and the tests import; the server reads
the curriculum's source files as data.

Build, run, test:
- Run: `cargo run --release` → http://localhost:4777. `build.rs` runs `npm ci` once (installs the pinned
  `typescript`, the only dev dependency), then `tsc`, and assembles `dist/`. Env: see Contracts.
- Checks: `npm run typecheck` (strict) · `npm test` (Node runs `tests/**/*.test.ts` as they are) · `cargo test`
  (includes the confidentiality check) · `cargo build --release`. With an overlay these run on the merged tree;
  `npm run typecheck:public`, `npm run test:public`, `SEL_PERSONAL=off cargo test` check the checkout alone.
- Look at a screen: `node tools/drive.mjs <name> <path> [--laptop|--desk] [--base=url] [--out=dir] <steps...>`
  (headless Chrome, a touch phone at 440 x 956 by default; screenshots in `/tmp/sel-shots/`; always `?dry`).
- After changing the curriculum, the events or `engine/content/rebuild.ts`: `node tools/fixtures.ts` (public)
  and `node tools/personal.mjs fixtures` (writes the overlay's fixtures), then `npm test && cargo test`.
- Confidentiality: `cargo run --release -- confidential-check`; a new term: `-- confidential-hash "term"`.

Last verified: 2026-11-29 @ public release commit

## Layout

| Path | Responsibility |
| --- | --- |
| `src/` | The server (Rust). Its own table below. |
| `LICENSE`, `checks/confidential-terms.txt` | MIT. SHA-256 hashes of protected terms (`src/confidential.rs`). |
| `tools/personal.mjs` | The personal overlay: `dir`, `stage` (merged tree in `target/personal/`, its own `found.ts`), `run [--public] CMD`, `fixtures`, `files`. |
| `build.rs` | With an overlay, builds from the merged tree (`node tools/personal.mjs stage`). Writes `web/src/games/found.ts`, runs `tsc` (web, then service worker) into `dist.next/`, copies `web/public` and every `web/src/**/*.css` (to `css/`), writes `sw.js` (`const BUILD = '<id>'` + the worker), `files.json`, `build.txt`, then swaps `dist.next` → `dist` in one rename. `SEL_SKIP_WEB=1` skips all of it. |
| `package.json`, `package-lock.json` | Only `devDependencies.typescript` (exact `7.0.2`). Scripts: `typecheck`, `build`, `test`. |
| `tsconfig.json` | Browser build: `web/src` + `engine` → `dist/js` (ES2023 modules, `rewriteRelativeImportExtensions`, `jsx: react` with `jsxFactory: createElement`, strict, `erasableSyntaxOnly`). |
| `tsconfig.test.json`, `tsconfig.sw.json` | Strict check of tests + `tools/fixtures.ts` (no emit; `tests/node.d.ts` declares the Node APIs used); the service worker (`web/sw/sw.ts`, WebWorker-free typing). |
| `engine/content/` | The curriculum: `types.ts` (schema, the seven ways `WAYS`/`WAY_INFO`, `Task`), `tracks.ts`, `tracks/<track>/NN-*.ts` (one unit per file, pure literals), `tracks/<track>/index.ts` (unit order), `index.ts` (`UNITS`, lookups), `companies.ts`, `rebuild.ts` (rules of rebuilding), `briefText.ts`. One learner's own (blank or sample in public, replaced by the overlay): `profile.ts` (name, background, deep-dive projects), `baseline.ts`, `focus.ts`, `evidence.ts`. Rules: `docs/content-guide.md`. |
| `engine/learner/model.ts` | The learner engine, pure: `LearnerState`, `Event`, `EVENT_TYPES`/`SHAPES`/`isValidEvent`, `apply`/`replay`, mastery, readiness, schedules, ways. |
| `engine/sync/log.ts`, `engine/ml/` | `Envelope`, `envelope()`, `sortLog`, `mergeLog`; pure ML math for the ML games. |
| `web/index.html`, `web/public/` | The page (links `css/ui/fonts.css`, `theme.css`, `kit.css`, `app/frame.css`, loads `/js/web/src/main.js`); manifest, icons (`icon.svg`, `icon-192/512.png`, `apple-touch-icon.png`), self-hosted Recursive font (`fonts/`, OFL). |
| `web/src/` | The app. Its own table below. |
| `web/sw/sw.ts` | Service worker: caches one build (`files.json`) per cache `sel-<build>`, serves the app offline, network-only for `/api`, `/pair`, `/oauth`. |
| `web/GAMES.md`, `docs/games/`, `docs/specs/` | How a game is built; game designs; the specifications of the earlier app (still the behavior; they name the earlier React/Node files). |
| `tests/engine/`, `tests/web/`, `tests/web/games/` | `node:test` suites ported from the earlier app (engine, content, ML, rebuild; next, sessions, ways, grading, problems; one per game + registry). `tests/engine/fixtures.test.ts` keeps `tests/fixtures/*.json` current. |
| `tests/fixtures/` | What the server must agree with, made from the engine by `tools/fixtures.ts` (`make.ts`): `curriculum.json`, `events.json`, `rebuild.json`. |
| `tools/` | `drive.mjs` (headless Chrome driver), `fixtures.ts`. |

### The server (`src/`)

| File | Responsibility |
| --- | --- |
| `confidential.rs` | The confidentiality check over `git ls-files` (`check`, `matches`, `term_line`); test `tracked_files_hold_no_confidential_term`; CLI `confidential-check`, `confidential-hash`. |
| `main.rs` | CLI subcommands, config, routes (`api`), auth (`authorized`, `allowed_host`, `same_origin`), static files (`serve_static`, ETag + `no-cache`), `/pair`, OAuth callback, tutor turns (`run_turn`, `turn`, `record_reply`, `deep_dive_project` from the profile), startup. |
| `http.rs` | HTTP/1.1 on `std::net::TcpListener`: thread per connection, keep-alive, Content-Length or chunked bodies (6 MB cap), dot-segment resolution like a URL parser. |
| `json.rs` | `Value` (keeps key order), strict `parse`, output identical to `JSON.stringify`, `parse_literal` for the curriculum's TS object literals (and a file's own `const`s), `obj!`. |
| `db.rs` | rusqlite: the earlier schema unchanged (`events`, `kv`, `tutor_threads`, `tutor_messages`); `Kv` trait. |
| `content.rs` | Reads `engine/content` through `config::source` (overlay first): tracks, unit order from each `index.ts`, each unit literal; questions, concepts, `unit_of`, skills; `profile()`. |
| `events.rs` | `is_valid` = `isValidEvent`. |
| `rebuild.rs` | `rebuild_source`, `writes`, `check_task`, `check_problem` (the regexes of `rebuild.ts`, matched by hand). |
| `grade.rs` | `read_ask`, `model_request`, `read_grade`, `grader` (POST through curl), `Jobs` (5 min, 200 max). |
| `claude.rs`, `problems.rs` | One Claude call (what the SDK 1.8 sent) through curl; new problems: `write_problem` (write + blind check, two attempts), `Problems` (stock per idea in `kv`, jobs 10 min / 100 max, 2 writes in flight, 6 h rest after a failure, daily cap on the New York day). |
| `tutor.rs`, `t3.rs` | Modes, intro, catalog, `parse_reply`, titles; T3 discovery, the `t3` CLI turn, OAuth (PKCE S256), MCP over curl. |
| `ota.rs`, `config.rs`, `util.rs` | The update folder on 127.0.0.1:4778; env and paths (`personal_dir`, `source`); random ids, SHA-256, base64url, New York time, URL coding, `curl()`. |

### The web app (`web/src/`)

| Path | Responsibility |
| --- | --- |
| `main.tsx` → `app/Root.tsx` | Boot: curriculum (`core/content.ts`), games (`games/registry.ts`), the device's log (`data/store.ts`), then the place the address names; `Guard` (a `Boundary`) per screen. `app/offline.ts`: service worker, persistent storage, `useBuild`, `applyUpdate`. |
| `ui/view.ts` | The app's own renderer (no library): `createElement`/`h`, `Fragment`, function components with `useState`, `useRef`, `useMemo`, `useCallback`, `useEffect`, `useLayoutEffect`, `useId`, `useExternal`; `createContext`/`useContext`, `createPortal`, `Boundary`, `lazy`/`Suspense`, `render`, `flush`; keyed reconciliation that keeps elements (CSS transitions run); React-shaped DOM attribute and event rules; JSX types (`jsx.d.ts`). |
| `ui/store.ts`, `ui/css.ts`, `ui/motion.ts` | `create()` store with selector hooks (replaces zustand); per-part stylesheets (`css(path)`, `stylesReady`); layout glides on a spring (`useGlide`, `Glide`, replaces motion's `layout`/`layoutId`). |
| `app/router.ts`, `app/Frame.tsx` | Routes on the History API (`useRoute`, `PLACES`), the frame (bar on a phone, spine from 900 px). |
| `core/*.ts` | Pure: `engine.ts` (the one door to `engine/`), `content.ts`, `play.ts`, `need.ts` (`learnerData`/`setLearnerData`: evidence, focus and way priors, swappable in tests), `forms.ts`, `sessions.ts`, `ways.ts`, `because.ts`, `grading.ts`, `problems.ts`, `next.ts`, `about.ts` (what the tutor is told about the learner; background from `profile.ts`). |
| `data/` | `api.ts` (`api()`, `DRY`, `INSTALLED`), `kv.ts` (IndexedDB), `store.ts` (`useLearner`, sync, study time), `grade.ts`, `problems.ts`. |
| `ui/theme.css`, `kit.tsx`, `kit.css`, `fonts.css`, `feel.ts`, `format.ts`, `Markdown.tsx` | The "Abacus" design, the pieces, sound and vibration, formats in America/New_York, the tutor's markdown. |
| `games/` | `types.ts`, `registry.ts`, `found.ts` (generated), `planned.ts`, `kit/` (`run.tsx` Runner/`useRun`/`Readout`, `Growth.tsx`, `rng.ts`), and 68 public games `games/<id>/` (the overlay may add more) (`logic.ts`, `index.ts`, `Board.tsx`, `<id>.css`). |
| `areas/` | `today`, `play` (map, idea sheet, questions), `game/GamePage.tsx`, `learn` (recall, fault, rebuild), `speak`, `tutor`, `progress`, `settings`, `onboarding`. |

## Entry points

- Server: `src/main.rs` (`cargo run --release`, or `target/release/sel`). OTA folder server: `ota::start`.
- Web: `web/index.html` → `dist/js/web/src/main.js`; service worker `dist/sw.js`.
- Build: `build.rs`. Tests: `npm test`, `cargo test`. Tools: `tools/drive.mjs`, `tools/fixtures.ts`.

## Key flows

- **Event → state**: a screen calls `useLearner().dispatch(event)` → `envelope()` appended to the log → `apply()`
  → saved (debounced) to IndexedDB. State is never edited directly.
- **Sync**: every 20 s and on showing or hiding: push unsent envelopes (`POST /api/events`, 500 at a time),
  pull `GET /api/events?after=cursor`, `mergeLog`, incremental `apply` or full `replay`. The server stores only
  events `events::is_valid` accepts (the same rules as `isValidEvent`, checked by fixtures).
- **A game run**: `/game/<id>` → `Runner` → `Board` calls `run.spend()` / `run.solve()` → `playEvent()` → `play`
  event. The board and its stylesheet load lazily (`lazy` waits for `stylesReady`).
- **Drawing**: `createElement` trees → `view.ts` reconciles into the DOM; a state change re-draws that component
  (microtask), an event handler's changes are drawn before the handler returns (`flush`), effects run after.
- **Stylesheets**: the four base sheets are in `index.html`; every other part calls `css('<path>')` when its
  module loads, in import order, so a screen sees the same cascade the Vite build gave it.
- **Offline**: `app/offline.ts` registers `/sw.js` (not in a dry run; needs HTTPS or localhost) → install caches
  `files.json` → the app opens from cache; a new build waits until all windows close or Settings "Install build".
- **Tutor**: `Tutor.tsx` sends `about` (`core/about.ts`) with `POST /api/tutor/threads` and `.../messages` →
  kept in `kv` `tutor.about` → `turn()` builds `tutor::intro_message` → T3 (`t3` CLI without OAuth; MCP
  `t3_thread_launch`/`send`/`wait`/`read` with it) → `parse_reply` → assistant message + `assess` events
  (device `sel-server`). The page polls the thread.
- **Grading**: `Recall.tsx`/`Fault.tsx` → `POST /api/grade` → `grade::read_ask` → `Jobs::start` (thread) →
  `grader` (curl to the proxy) → page polls `GET /api/grade/:id`.
- **New problems**: `Rebuild.tsx` → `POST /api/problems` → `Problems::start` → stock in `kv`
  (`problems.stock.<idea>`) or a write (`problems::threaded` → `write_problem` → `claude::create`) → page polls
  `GET /api/problems/:id` (90 s). `POST /api/problems/warm` keeps one ready. Nothing written is executed.

## Boundaries and contracts

- Event envelope `{seq?, id, device, at, e}` (`at` may have a fraction). Events stay replay-compatible: add
  optional fields, never repurpose. `play`, `learn`, `rehearse` as in `engine/learner/model.ts`.
- API (unchanged from the Node server, compared request by request): `GET/POST /api/events`, `GET /api/health`,
  `GET /api/pairing` (loopback), `GET /pair?token=`, `GET /api/tutor/status|models|threads`, `POST
  /api/tutor/threads` (`{mode, focus, model?, about?}`), `GET|DELETE /api/tutor/threads/:id`, `POST
  /api/tutor/threads/:id/messages` (`{text, about?}`), `POST /api/tutor/connect|disconnect` (loopback),
  `GET /oauth/t3/callback`, `POST /api/grade`, `GET /api/grade/:id`, `POST /api/problems`, `POST
  /api/problems/warm`, `GET /api/problems/:id`. Static: any address without an extension is `index.html`; a
  missing file with one is 404. `about` is new and optional.
- Auth: loopback free; otherwise bearer token or `sel_token` cookie (token in `kv` `access.token`). Host allowlist
  (localhost, `<hostname>.local`, `*.ts.net`, this machine's addresses), Origin check on writes, JSON-only bodies.
- Env: `PORT` (4777), `SEL_OTA_PORT` (4778), `SEL_DATA` (`~/.local/share/SEL`; `~/Library/Application
  Support/SEL` on a Mac), `SEL_WEB` (`<root>/dist`), `SEL_ROOT` (the checkout; default the build's own),
  `SEL_GRADER_URL|KEY_FILE|MODEL|EFFORT`, `SEL_CLAUDE_URL|KEY_FILE`, `SEL_PROBLEM_MODEL|EFFORT|DAILY`,
  `SEL_TUTOR_PROVIDER|MODEL`, `SEL_PERSONAL` (overlay folder; `off` disables; default `<SEL_DATA>/personal`).
  Deep-dive project folders come from `profile.ts` `deepDive.projects` (each may name an env override).
- **Database: SQLite through `rusqlite` 0.37 (`bundled`)**, the only crate. Why: the app has always kept its
  log in SQLite (`sel.db`), the data is one learner's and local, and keeping the same file means the existing
  data folder is used as it is; `bundled` compiles SQLite in, so nothing is installed.
- **System tools called with `std::process::Command`** (std has no TLS, HTTP client, or interface list):
  - `curl` (`util::curl`, everything on stdin as a config file, so no key or body is in a process list):
    the grader (`POST {SEL_GRADER_URL}`), Claude (`POST {SEL_CLAUDE_URL}/v1/messages`), T3 OAuth (`GET
    /.well-known/oauth-authorization-server`, `POST` registration, `POST` token), T3 MCP (`POST {origin}/mcp`).
  - `~/.t3/bin/t3 thread start|send --wait --json ... -` (`t3::cli_turn`, message on stdin, 20 min) and `kill
    <pid>` when it runs past that; `kill -0 <pid>` to see whether T3 runs where there is no `/proc`.
  - `hostname -I` (this machine's addresses; `ifconfig` on a Mac), `hostname` (when `/proc/sys/kernel/hostname`
    is missing), `scutil --get LocalHostName` (Mac).
  - Build only: `npm ci` (when `node_modules/.bin/tsc` is missing), `node_modules/.bin/tsc`, and `node
    tools/personal.mjs dir|stage` (the overlay). Tests: `git ls-files -z` (the confidentiality check).
- T3 bridge: origin from `~/.t3/userdata/server-runtime.json`; models from `~/.t3/userdata/settings.json` and
  `model-manifest.json`; token `kv` `t3.token`, client `kv` `t3.client`.
- Tutor reply protocol: a trailing ```` ```sel ```` JSON block `{"assess":[{skill,level,note}],"next":[ids]}`.

## Change recipes

- **Add a game**: `web/src/games/<id>/` (`logic.ts`, `index.ts`, `Board.tsx` importing `createElement`/`Fragment`
  from `ui/view.ts`, `<id>.css` linked with `css('games/<id>/<id>.css')`), `tests/web/games/<id>.test.ts`;
  `cargo build` adds it to `found.ts`. Follow `web/GAMES.md`.
- **Add a place or a screen**: `web/src/areas/<name>/` default export, a `Section` in `app/router.ts` (and
  `PLACES`), a line in `AREAS` in `app/Root.tsx`; call `setStudyArea()`; link its CSS with `css()`.
- **Add a lesson or unit**: the unit file under `engine/content/tracks/<track>/` (literals only, or a top-level
  `const` of the same file), appended to that track's `index.ts`; `node tools/fixtures.ts`; `npm test && cargo test`.
- **Add an event**: `Event`, `EVENT_TYPES`, `SHAPES`, `apply` in `engine/learner/model.ts`; the same shape in
  `src/events.rs`; a case in `tests/fixtures/make.ts`; `node tools/fixtures.ts`; tests; restart the server.
- **Change tutor behaviour**: `src/tutor.rs` (prompts, parsing), `web/src/core/about.ts` (the learner summary),
  `engine/content/profile.ts` (background, deep-dive blurb, projects; read by both sides).
- **Put your own content in**: copy the public file to the same path under the overlay and edit it (README,
  "Your own content"); `node tools/personal.mjs fixtures`; `npm test && cargo test`, then the `:public` checks.
- **Protect a new term**: `cargo run --release -- confidential-hash "term"` into `checks/confidential-terms.txt`.
- **Change grading or problem prompts**: `src/grade.rs`, `src/problems.rs` and their tests (the text is checked).
- **Release the web app**: `cargo build --release` (rewrites `dist/`; the running server serves it at once;
  installed apps pick the new build up on the next launch or from Settings).
- **Switch the live service**: README, "Running it as the service".

## Invariants and gotchas

- **No personal content in tracked files.** One learner's employers, projects, stories, names, paths, hosts and
  addresses live only in the overlay; `cargo test` fails on a protected term (LICENSE is exempt). Public sample
  learner: "Sam" (fictional; facts fixed in `tracks/behavioral/03-story-bank.ts`); sample project: SEL itself.
- **Overlay**: a file replaces the public one of the same path whole, so the public tests must pass on both trees.
  Seven story games (`sixty`, `twominutes`, `hardones`, `deeper`, `coverage`, `screens`, `cut`) and the
  projects-track games are overlay-only; in public they show as planned (`planned.ts`).
- **SEL teaches only what the learner lacks** (`core/need.ts`); see `docs/specs/` and the earlier map's rules,
  which still hold (gaps in `focus.ts`, proof forms in `forms.ts`, the chat profile is a first guess only).
- Design "Abacus" (`ui/theme.css`): one indigo ground, color on the pieces, no cards, shadows or emoji.
- Replay is deterministic; `apply` never throws; the server stores only known event types.
- The server reads `engine/content/**/*.ts` as data at start: a unit file with an expression in it stops the
  server (and `cargo test`). `tests/fixtures/*.json` must be regenerated after content, event or rebuild changes.
- `dist/` is live and generated; never edit it. `web/src/games/found.ts` is generated (committed).
- Every `.tsx` imports `createElement` and `Fragment`; never name a local `createElement`. Boards may use `h`.
- Stylesheets load per part, in import order; two parts may define the same class (`.idea` is the map's and the
  game sheet's): which wins depends on what has loaded, as it did under Vite.
- `?dry` on any address: reads from the server, refuses writes, keeps nothing, no service worker.
- The service worker needs a secure origin: localhost, or HTTPS (`tailscale serve`). Over plain http on the LAN
  the app works online only.
- Loopback requests skip auth: never put the server behind a proxy that makes remote requests look local
  (`tailscale serve` to the OTA folder is loopback-only by design).
- `tools/drive.mjs` passes `--password-store=basic`: without it Chrome on Linux waits on the desktop keyring and
  never loads a page.
