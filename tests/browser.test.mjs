// The agent-browser CLI starts a background daemon on its first call, and the
// daemon inherits the caller's output handles. Read through a pipe, the call
// would not return until the daemon exits, which froze scans at startup
// (2026-12-12). These tests run a stand-in CLI; no Chrome, no Fandango.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { evalInChrome } from '../src/browser.mjs';

const FAKE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'fake-agent-browser.mjs');
const HOLD_MS = 10000; // how long the stand-in daemon keeps the handles open
const dir = mkdtempSync(path.join(tmpdir(), 'seat-scout-browser-'));
const pidFile = path.join(dir, 'daemon.pid');

after(() => {
  try { process.kill(Number(readFileSync(pidFile, 'utf8'))); } catch { /* already gone */ }
  rmSync(dir, { recursive: true, force: true });
});

test('evalInChrome returns as soon as the CLI exits, even while a daemon it started holds the output open', () => {
  const cfg = {
    browserSession: 'test', cdpPort: 0,
    agentBrowserBin: `"${process.execPath}" "${FAKE}" "${pidFile}" ${HOLD_MS}`,
  };
  const started = Date.now();
  assert.equal(evalInChrome(cfg, '1'), 'ok');
  assert.ok(Date.now() - started < HOLD_MS / 2, `took ${Date.now() - started} ms`);
});
