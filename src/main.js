(function () {
  'use strict';
  // Classic script: wires logic, render, audio, input and game together.
  // Loaded last in index.html. Does nothing when there is no document.
  if (typeof document === 'undefined') return;

  var WIDTH = 800;
  var HEIGHT = 600;

  var canvas = document.getElementById('game');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  var ctx = canvas.getContext('2d');

  var win = typeof window !== 'undefined' ? window : globalThis;
  var AudioCtor = win.AudioContext || win.webkitAudioContext;
  var audio = OrbAudio.createAudio(AudioCtor);

  var storage = {
    getItem: function (key) { return win.localStorage.getItem(key); },
    setItem: function (key, value) { win.localStorage.setItem(key, value); },
  };

  var audioResumed = false;
  var game = null;

  function onAction(kind) {
    if (!audioResumed) {
      audioResumed = true;
      audio.resume();
    }
    if (game) game.onAction(kind);
  }

  var input = OrbInput.createInput(canvas, win, WIDTH, HEIGHT, onAction);

  game = OrbGame.createGame({
    canvas: canvas,
    ctx: ctx,
    logic: OrbLogic,
    render: OrbRender,
    audio: audio,
    input: input,
    storage: storage,
    raf: function (fn) { return requestAnimationFrame(fn); },
    now: function () { return Date.now(); },
    scores: typeof OrbScores !== 'undefined' ? OrbScores : null,
    ui: typeof OrbUI !== 'undefined' ? OrbUI.createUI(document) : null,
  });

  // Exposed for tests and debugging.
  win.OrbApp = { game: game };

  game.start();
})();
