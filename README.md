# Orb Rush

Orb Rush is a fast, single-screen arcade game played in the browser. Glowing orbs drift onto the field and you steer your player to collect them before they fade. Each orb you collect builds a combo that raises your score multiplier, while hazards that speed up over time threaten your lives. A stats panel and a top-5 leaderboard sit beside the playfield, outside the canvas, and a new personal high score is celebrated with an animated banner.

## Features

- **Combo multiplier:** consecutive orb pickups build a combo; every five hits raise the multiplier, up to a cap.
- **Escalating hazards:** hazards spawn more often and move faster the longer you survive.
- **Lives:** hits cost a life and grant a brief invulnerability window; the run ends when lives run out.
- **Stats panel:** score, best score, lives, combo and multiplier are shown in a panel beside the canvas, so the playfield is never covered.
- **Top-5 leaderboard:** the five best scores are saved in `localStorage` under the key `orbrush.top5`, sorted highest first and shown in a larger font beside the canvas.
- **New high score banner:** when a run places first on the leaderboard, the leaderboard row pulses and an animated "New high score!" banner appears.
- **Sound:** synthesized audio via the Web Audio API, with background music that plays during a run, start and level-up sound effects, a record sound effect for a new high score, and orb and hit sounds with pitch rising along the combo.
- **Particles:** collecting orbs and taking hits emits particle bursts and screen shake.
- **Mouse, touch and keyboard:** steer with the pointer, a finger, or the arrow keys / WASD.

## Tech stack

- Plain HTML5, CSS and vanilla JavaScript: no frameworks and no build step.
- Canvas 2D for rendering the playfield.
- Web Audio API for sound and music; `localStorage` for the top-5 scores and the best score.
- Scripts are UMD-style classic scripts that attach to globals in the browser and export under Node, so the same files are testable.
- Node's built-in test runner (`node --test`) for tests.

## Getting started

### Prerequisites

- A modern browser (current Chrome, Firefox, Safari or Edge).
- Node 18 or newer, to run the tests.
- Python 3, to serve the game locally with `make run`.
- `make`, to use the `run` and `test` targets.

### Install

There are no packages to install. Open a terminal in the project folder (the one containing `Makefile` and `index.html`) and continue with the steps below.

## How to run

Start the local server:

```sh
make run
```

`make run` serves the project on port 8000; then visit `http://localhost:8000`. You can also open `index.html` directly in your browser, since the game works from `file://` as well.

## How to test

```sh
make test
```

`make test` runs every `tests/*.test.js` file with Node's built-in test runner.

## Project layout

- `index.html`: the page shell; holds the stats panel, the canvas and the leaderboard panel, and loads the scripts in order.
- `style.css`: page styling; centers the layout, styles the side panels, and holds the pulse and banner animations.
- `src/`: game source.
  - `logic.js`: game state, orb and hazard simulation, scoring and combo rules.
  - `render.js`: canvas drawing of the playfield and particle effects.
  - `audio.js`: synthesized sound effects and background music.
  - `scores.js`: top-5 score list: loading, saving and inserting scores in `localStorage`.
  - `ui.js`: DOM updates for the stats panel, the leaderboard and the new high score banner.
  - `input.js`: pointer, touch and keyboard input.
  - `game.js`: game phases, the main loop, events, high score and leaderboard handling.
  - `main.js`: wires the modules together and starts the game in the browser.
- `tests/`: automated tests (`*.test.js`) and shared helpers in `tests/helpers/`.
- `docs/PLAN.md`: the project plan, goals, enhancements and module status.
- `Makefile`: the `run` and `test` targets.

## Plan

See [docs/PLAN.md](docs/PLAN.md) for the goal, stack decisions, commands, enhancements and module list.
