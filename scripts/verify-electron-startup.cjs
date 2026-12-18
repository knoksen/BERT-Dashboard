// Exercise the real entry points in an isolated package with a mocked Electron API.
// This verifies Node's module resolution under "type": "module" without launching a GUI.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
assert.equal(pkg.type, 'module', 'The renderer package must remain ESM');
assert.equal(path.extname(pkg.main), '.cjs', 'Electron main must be CommonJS');

const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'bert-electron-'));
try {
  fs.mkdirSync(path.join(fixture, 'electron'), { recursive: true });
  fs.mkdirSync(path.join(fixture, 'node_modules', 'electron'), { recursive: true });
  fs.copyFileSync(path.join(root, 'package.json'), path.join(fixture, 'package.json'));
  for (const file of ['main.cjs', 'preload.cjs', 'ai-runtime.cjs']) {
    fs.copyFileSync(path.join(root, 'electron', file), path.join(fixture, 'electron', file));
  }
  fs.writeFileSync(path.join(fixture, 'node_modules', 'electron', 'index.js'), `
    const path = require('node:path');
    const state = {};
    module.exports = {
      state,
      ipcMain: { handle() {} },
      app: { whenReady: () => Promise.resolve(), on() {}, quit() {} },
      BrowserWindow: class {
        constructor(options) {
          state.options = options;
          this.webContents = { setWindowOpenHandler() {}, on() {} };
        }
        loadFile(file) { state.file = file; }
        once() {}
        on() {}
      },
      Menu: { buildFromTemplate: () => ({}), setApplicationMenu() {} },
      contextBridge: { exposeInMainWorld(name, value) { state.exposed = { name, value }; } },
      dialog: { showErrorBox(title, message) { console.error(title, message); process.exitCode = 1; } }
    };
  `);
  const result = spawnSync(process.execPath, ['-e', `
    const assert = require('node:assert/strict');
    const path = require('node:path');
    const { state } = require('electron');
    require('.');
    setImmediate(() => {
      try {
        assert.equal(state.file, path.join(process.cwd(), 'dist', 'index.html'));
        const prefs = state.options.webPreferences;
        assert.equal(prefs.contextIsolation, true);
        assert.equal(prefs.nodeIntegration, false);
        assert.equal(prefs.preload, path.join(process.cwd(), 'electron', 'preload.cjs'));
        require(prefs.preload);
        assert.equal(state.exposed.name, 'electron');
        assert.equal(state.exposed.value.platform, process.platform);
      } catch (error) {
        console.error(error);
        process.exitCode = 1;
      }
    });
  `], { cwd: fixture, env: { ...process.env, NODE_ENV: 'production' }, encoding: 'utf8', timeout: 10000 });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stderr || result.stdout || 'Electron entry smoke test failed');
  console.log('Electron entry points: PASS (mocked main process and preload)');
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}
