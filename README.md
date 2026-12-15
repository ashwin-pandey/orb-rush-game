# Orb Rush

Orb Rush is a fast, single-screen arcade game played in the browser. Glowing orbs drift onto the field and you steer your player to collect them before they fade. Each orb you collect builds a combo that raises your score multiplier, while hazards that speed up over time threaten your lives. Every run is pushed harder than the last, and your best score is kept between sessions.

## Features

- **Combo multiplier:** consecutive orb pickups build a combo; every five hits raise the multiplier, up to a cap.
- **Escalating hazards:** hazards spawn more often and move faster the longer you survive.
- **Lives:** hits cost a life and grant a brief invulnerability window; the run ends when lives run out.
- **Particles:** collecting orbs and taking hits emits particle bursts and screen shake.
- **Sound:** synthesized sound effects via the Web Audio API, with pitch rising along the combo.
- **Persistent high score:** your best score is saved in `localStorage` and shown on screen.
- **Mouse, touch and keyboard:** steer with the pointer, a finger, or the arrow keys / WASD.

## Tech stack

- Plain HTML5, CSS and vanilla JavaScript: no frameworks and no build step.
- Canvas 2D for rendering.
- Web Audio API for sound and `localStorage` for the high score.
- Scripts are UMD-style classic scripts that attach to globals in the browser and export under Node, so the same files are testable.
- Node's built-in test runner (`node --test`) for tests.

## Getting started

You need:

- A modern browser (current Chrome, Firefox, Safari or Edge).
- Node 18 or newer, to run the tests.
- Python 3 (optional), to serve the game locally with `make run`.

To play, either run the local server or open the file directly:

```sh
make run
```

`make run` starts a static server on port 8000; then visit `http://localhost:8000`. You can also open `index.html` directly in your browser by double-clicking it, since the game works from `file://` as well.

To run the test suite:

```sh
make test
```

`make test` runs every `tests/*.test.js` file with Node's built-in test runner.

## Project layout

- `index.html`: the page shell; loads the stylesheet and the scripts in order.
- `style.css`: page styling; centers the canvas and disables touch gestures on it.
- `src/`: game source.
  - `logic.js`: game state, orb and hazard simulation, scoring and combo rules.
  - `render.js`: canvas drawing, HUD, and particle effects.
  - `audio.js`: synthesized sound effects.
  - `input.js`: pointer, touch and keyboard input.
  - `game.js`: game phases, the main loop, events and high score.
  - `main.js`: wires the modules together and starts the game in the browser.
- `tests/`: automated tests (`*.test.js`) and shared helpers in `tests/helpers/`.
- `docs/PLAN.md`: the project plan, goals and module status.
- `Makefile`: the `run` and `test` targets.

## Plan

See [docs/PLAN.md](docs/PLAN.md) for the goal, stack decisions, commands and module list.
