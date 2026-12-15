# Orb Rush: Plan

## Goal

Build a complete, running, addictive browser game. Orb Rush is a single-screen arcade game: collect orbs to build a combo and score multiplier while escaping hazards that speed up over time. Lives, particles, sound and a persistent high score drive the "one more run" loop.

## Stack and why

- **Plain HTML, CSS and vanilla JavaScript.** No framework and no bundler, so the game opens from `file://` with nothing to install.
- **Canvas 2D** for rendering: simple, fast enough for a small number of sprites and particles, and needs no assets.
- **Web Audio API** for sound effects, synthesized in code so no audio files are needed.
- **`localStorage`** for the persistent high score.
- **Node's built-in test runner** (`node --test`) for tests, so there are no test dependencies to install.

## Commands

- `make run`: serves the project with `python3 -m http.server 8000`; open `http://localhost:8000`.
- Opening `index.html` directly in a browser also works.
- `make test`: runs `node --test tests/*.test.js`.

## UMD classic-script assumption

Each file in `src/` is a classic script wrapped in an IIFE. It attaches its API to a global (`OrbLogic`, `OrbRender`, `OrbAudio`, `OrbInput`, `OrbGame`) when loaded in a browser, and uses `module.exports` when `module` is defined. This means:

- The page works from `file://` because no ES modules or fetches are needed.
- The same files load under Node for tests, through a `vm` helper that runs each script in a fresh context.
- Scripts must be loaded in the order listed in `index.html`; `main.js` is last and wires the others together.

## Enhancements

- **Side panels outside the canvas:** the score card was moved out of the game canvas into a stats panel beside it, so no part of the playfield is covered.
- **Stats panel:** score, best, lives, combo and multiplier are rendered as DOM text (`src/ui.js`).
- **Top-5 leaderboard:** the top five scores are stored in `localStorage` under `orbrush.top5` (`src/scores.js`), sorted highest first, and shown in a larger font beside the canvas.
- **New high score animation:** a run that places first on the leaderboard pulses its row and shows an animated "New high score!" banner.
- **Audio:** looping background music during a run, plus start, level-up and record sound effects (`src/audio.js`).

## Modules

- [x] `src/logic.js`: game state, orb and hazard simulation, scoring, combo and lives.
- [x] `src/render.js`: canvas drawing of the playfield and particle effects.
- [x] `src/audio.js`: synthesized sound effects and background music.
- [x] `src/scores.js`: top-5 score list in `localStorage`.
- [x] `src/ui.js`: stats panel, leaderboard and new high score banner.
- [x] `src/input.js`: pointer, touch and keyboard input.
- [x] `src/game.js`: game phases, main loop, events, high score and leaderboard.
- [x] `src/main.js`: browser bootstrap that wires the modules and starts the game.
