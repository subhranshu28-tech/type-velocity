# TYPE VELOCITY

A gamified, space-themed typing practice arcade. Four arcade drills, one
keyboard: race a rival, survive a zombie horde, shoot down asteroids and sprint
the clock while every keystroke is measured.

Built with **React 19 + TypeScript + Vite** on the front end, a **Java 21
scores API** on the back end, pure CSS, LocalStorage persistence and a
**Docker** image that bundles both. No external assets, no tracking, works
offline for solo play.

![React](https://img.shields.io/badge/React-19-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178c6)
![Vite](https://img.shields.io/badge/Vite-8-646cff)
![Java](https://img.shields.io/badge/Java-21-e76f00)
![Docker](https://img.shields.io/badge/Docker-ready-2496ed)

**[Live demo →](https://subhranshu28-tech.github.io/type-velocity/)** — the static
build runs on GitHub Pages in Local mode (no Java API).

---

## Quick start

### Docker (app + Java API together)

```bash
docker compose up --build
# open http://localhost:8080
```

The leaderboard lives in a named volume (`scores`), so scores survive restarts.
Without Docker:

```bash
docker build -t type-velocity .
docker run -p 8080:8080 -v type-velocity-data:/app/data type-velocity
```

### Local development

```bash
pnpm install
pnpm dev        # http://localhost:5173 (proxies /api to :8080)
```

Run the Java API in a second terminal (JDK 21, no Maven needed):

```bash
javac -d /tmp/tv-classes server/typevelocity/Server.java
PORT=8080 PUBLIC_DIR=dist DATA_DIR=./data java -cp /tmp/tv-classes typevelocity.Server
```

```bash
pnpm build      # type-check + production build into dist/
pnpm preview    # serve the production build
pnpm test       # engine + UI flow tests (Vitest)
```

Node 20+ and JDK 21+ are recommended. `dist/` uses relative asset paths, so it
also runs from any static host or a local web server. The in-app leaderboard
degrades to "Local mode" automatically when the API is not reachable.

---

## The four modes

| Mode | Code | Format | Win condition | Focus |
| --- | --- | --- | --- | --- |
| **Typing Racer** 🏎️ | TR-01 | 25-word drag race, 45 s cap | Beat the rival to the flag | clean speed |
| **Zombie Survival** 🧟 | ZS-02 | 60 s horde | Miss fewer than 12 keystrokes | nerve + accuracy |
| **Space Shooter** 🚀 | SS-03 | 60 s asteroid barrage | Destroy as many asteroids as possible | burst speed |
| **Speed Runner** 🏃 | SR-04 | 30 s straight sprint | Cover maximum distance | raw speed |

Each mode shares **one typing engine** (`src/hooks/useTypingEngine.ts`) but gets
its own animated stage (`src/components/GameStage.tsx`), accent theme, word
pool, score multiplier and result framing:

- **Racer** — a rival car advances on its own 38-second pace; typing moves your
  car and the run ends at the flag or when the rival wins.
- **Zombie** — every live typo pulls the horde closer. Twelve uncorrected
  mistakes overrun the barricade and end the run early.
- **Shooter** — each completed word fires a laser and counts as a destroyed
  asteroid. Three shield pips track your error budget.
- **Speed Runner** — a solo track sprint; the runner advances with your cursor.

The engine is deliberately isolated so the visuals can be swapped without
touching the scoring rules.

---

## Scoring and metrics

One "word" is five characters, the standard typing-test convention.

```
WPM           = (correct characters / 5) / minutes elapsed
Raw WPM       = (all typed characters / 5) / minutes elapsed
Accuracy      = correct keystrokes / total keystrokes × 100
Consistency   = 100 − coefficient of variation of per-second raw speeds
Score         = wpm × 10 × (accuracy / 100)^1.6 × mode bonus
                + min(500, max combo × 2)
                + completion bonus
XP            = score / 10 + 10  (+25 for a new personal best)
```

- Wrong characters stay marked until corrected, so accuracy reflects the text
  actually on screen.
- Pressing space mid-word skips the rest of the word and counts the missing
  letters as errors.
- **Combo** counts unbroken correct keystrokes; backspace resets it.
- **Levels** use a fixed XP curve (0 → 300 → 800 → 1,500 → 2,500 …) with rank
  titles at each tier.
- Results show the outcome in the mode's language — *Race won*, *Horde
  survived*, *Overrun*, *Run complete*.

## Achievements

Fourteen badges span the arcade: first run, 40/60/80 WPM, 98%/100% accuracy,
a 100-character combo, all four modes, ten runs, a three-day streak, a
1,000-point run, a race win, a clean horde survival and 40 asteroids destroyed.

---

## Java scores API

A single-file, dependency-free Java 21 server (`server/typevelocity/Server.java`)
serves the built app **and** the leaderboard on one origin.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | `{"status":"ok","scores":N,"time":"…"}` |
| `GET` | `/api/leaderboard?mode=all\|racer\|zombie\|shooter\|speed&limit=10` | ranked scores |
| `POST` | `/api/scores` | submit `{name, mode, wpm, accuracy, score}` |

Details:

- Scores are validated (name ≤ 18 clean characters, known mode, sensible WPM,
  accuracy and score ranges), ranked by score then WPM, and capped at the 400
  best entries.
- Persistence is append-friendly NDJSON (`data/scores.ndjson`) with atomic
  replace on save; the file is loaded on boot.
- Static serving has SPA fallback, MIME types, cache headers, `nosniff`,
  `no-referrer` and path-traversal protection.
- CORS is enabled, so a separately hosted front end can point at the API with
  `VITE_API_BASE=https://…`.
- The UI submits every finished run best-effort; a missing API never blocks
  gameplay.

Configuration: `PORT` (8080), `PUBLIC_DIR` (public), `DATA_DIR` (data).

---

## Project structure

```
src/
  App.tsx                 screen routing + profile/run persistence + score submit
  main.tsx                React entry point
  types.ts                shared domain types
  data/
    modes.ts              mode definitions (duration, words, accents, breach)
    words.ts              offline word pools + deterministic text builder
    achievements.ts       badge definitions and checks
  hooks/
    useTypingEngine.ts    pure typing rules + the React run engine
  lib/
    metrics.ts            WPM, accuracy, consistency, score, XP, streak
    storage.ts            LocalStorage schema (profile + last 40 runs)
    api.ts                Java leaderboard client (timeout, graceful fallback)
    sound.ts              WebAudio key/error/finish blips (no audio files)
  components/
    Starfield.tsx         canvas starfield, nebulas, shooting stars
    TypingArea.tsx        memoised word/character rendering with caret
    GameStage.tsx         racer / zombie / shooter / runner mini-game strip
    Chart.tsx             SVG speed-over-time chart
    AppHeader.tsx         brand, streak, sound, pilot chip
    Icons.tsx             inline SVG icon set + logo
  screens/
    LoginScreen.tsx
    Dashboard.tsx         profile, modes, leaderboard, flight log, badges
    GameScreen.tsx
    ResultsScreen.tsx
  styles/global.css       design tokens, layout, motion, responsive rules
server/typevelocity/Server.java   Java 21 API + static host (no dependencies)
test/
  engine.test.ts          typing rules and metric unit tests
  ui.test.tsx             full login → run → results flow in jsdom
Dockerfile                multi-stage: Node build → JDK compile → JRE runtime
docker-compose.yml        one-command app + persistent leaderboard volume
```

### LocalStorage keys

| Key | Contents |
| --- | --- |
| `type-velocity.profile.v1` | name, XP, sound, badges, bests, play counts, totals |
| `type-velocity.runs.v1` | the 40 most recent run results |

Corrupt or unavailable storage is handled gracefully; the app still works for
the session. The Java leaderboard is optional and separate.

---

## Deployment

### GitHub Pages (static demo)

The site is published from the `gh-pages` branch, which holds the built `dist/`
output (including `.nojekyll`) rather than source. Republish after changes:

```bash
./scripts/publish-pages.sh
```

That builds, commits the output to an orphan `gh-pages` branch and force-pushes
it. Pages serves it at
<https://subhranshu28-tech.github.io/type-velocity/>.

The Pages deployment has no Java process, so the dashboard leaderboard shows
**Local mode** and all progress stays in the visitor's LocalStorage. Run the
Docker image for the shared leaderboard.

### Full stack

`docker compose up --build` publishes both the app and the Java scores API on
port 8080. The `scores` named volume keeps the leaderboard across restarts.

---

## Notes

- **Keyboard first.** On phones the hidden capture field opens the soft
  keyboard, handles backspace through a zero-width sentinel, and the HUD
  shrinks to the visual viewport so it stays above the keyboard.
- **Accessibility.** Semantic buttons, progressbar roles, visible focus rings,
  and `prefers-reduced-motion` is respected (starfield becomes static, stage
  animations stop).
- **Offline.** No fonts, images or scripts are fetched at runtime. The
  starfield is a canvas, the chart is hand-built SVG, sound is synthesised with
  WebAudio, and all word pools ship in the bundle.
- **Privacy.** Solo progress stays in LocalStorage on the device. Only the
  leaderboard submission (name, mode, WPM, accuracy, score) leaves the browser,
  and only when the Java API is running.
