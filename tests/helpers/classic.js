'use strict';
// Loads a file the way a browser classic <script> would: in a fresh V8
// context with no module, require or exports bindings. Returns the sandbox
// so the test can inspect the globals the script defined.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repoRoot = path.join(__dirname, '..', '..');

function loadClassic(filePath, extraGlobals = {}) {
  const abs = path.isAbsolute(filePath) ? filePath : path.join(repoRoot, filePath);
  const code = fs.readFileSync(abs, 'utf8');
  const sandbox = Object.assign({}, extraGlobals);
  vm.runInNewContext(code, sandbox, { filename: abs });
  return sandbox;
}

module.exports = { loadClassic };
