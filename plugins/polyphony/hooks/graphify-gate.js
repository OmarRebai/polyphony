#!/usr/bin/env node
// SessionStart hook: every git project gets a graphify code graph. Missing graphify-out/graph.json:
// start `graphify update .` (code AST, no LLM) in the background and tell Claude. graphify CLI missing:
// tell Claude to tell the user how to install it. Opt out: userConfig graphify=false.
// Self-test: node graphify-gate.js --self-test

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

// Ignore graphify-out/ locally via .git/info/exclude: no tracked .gitignore change, no diff in the user's repo.
// Skipped when already ignored (or committed on purpose: then graph.json exists and the gate never gets here).
function ignoreGraphOut(cwd) {
  const git = (...a) => spawnSync('git', a, { cwd, encoding: 'utf8', windowsHide: true });
  if (git('check-ignore', '-q', 'graphify-out/').status === 0) return;
  const p = git('rev-parse', '--git-path', 'info/exclude').stdout.trim();
  if (!p) return;
  const file = path.resolve(cwd, p);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let cur = '';
  try { cur = fs.readFileSync(file, 'utf8'); } catch { /* new file */ }
  fs.appendFileSync(file, `${cur && !cur.endsWith('\n') ? '\n' : ''}# added by polyphony graphify-gate\ngraphify-out/\n`);
}

const LOCK_MS = 30 * 60 * 1000; // a build started less than 30 min ago is still running (or failed): don't start another
const INSTALL = 'pip install graphifyy && graphify install --platform claude (https://github.com/Graphify-Labs/graphify)';

function enabled(env) {
  const v = env.CLAUDE_PLUGIN_OPTION_GRAPHIFY ?? env.CLAUDE_PLUGIN_OPTION_graphify;
  return v === undefined || !/^(false|0|no|off)$/i.test(String(v).trim());
}

function findOnPath(cmd, env) {
  const exts = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  for (const dir of String(env.PATH || env.Path || '').split(path.delimiter)) {
    for (const ext of exts) {
      const p = path.join(dir, cmd + ext);
      try { if (dir && fs.statSync(p).isFile()) return p; } catch { /* not here */ }
    }
  }
  return null;
}

// Returns { action: 'skip' | 'install-hint' | 'build', context? }
function decide({ cwd, env, exists, cli, lockAge }) {
  if (!enabled(env) || !cwd || !exists(path.join(cwd, '.git'))) return { action: 'skip' };
  if (exists(path.join(cwd, 'graphify-out', 'graph.json'))) return { action: 'skip' };
  if (!cli) {
    return { action: 'install-hint', context: `polyphony: this project has no graphify graph and the graphify CLI is not installed. Tell the user once: install with \`${INSTALL}\`, or turn this off with /plugin configure polyphony@polyphony (graphify = false).` };
  }
  if (lockAge !== null && lockAge < LOCK_MS) return { action: 'skip' };
  return { action: 'build', context: 'polyphony: no graphify graph here, so `graphify update .` (code only, no LLM) is building it in the background. graphify-out/graph.json appears when done; until then, explore code normally.' };
}

if (process.argv.includes('--self-test')) {
  const assert = require('assert');
  const has = (...ps) => (p) => ps.some((x) => p.endsWith(x));
  const base = { cwd: '/repo', env: {}, cli: '/bin/graphify', lockAge: null };
  assert.strictEqual(decide({ ...base, exists: has('.git') }).action, 'build');
  assert.strictEqual(decide({ ...base, exists: has('.git', 'graph.json') }).action, 'skip');
  assert.strictEqual(decide({ ...base, exists: has('nothing') }).action, 'skip'); // not a git repo
  assert.strictEqual(decide({ ...base, cli: null, exists: has('.git') }).action, 'install-hint');
  assert.strictEqual(decide({ ...base, lockAge: 60000, exists: has('.git') }).action, 'skip'); // build in progress
  assert.strictEqual(decide({ ...base, lockAge: LOCK_MS + 1, exists: has('.git') }).action, 'build'); // stale lock
  assert.strictEqual(decide({ ...base, env: { CLAUDE_PLUGIN_OPTION_GRAPHIFY: 'false' }, exists: has('.git') }).action, 'skip');
  assert.strictEqual(decide({ ...base, env: { CLAUDE_PLUGIN_OPTION_GRAPHIFY: 'true' }, exists: has('.git') }).action, 'build');
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  try {
    let cwd;
    try { cwd = JSON.parse(input).cwd; } catch { /* fall back below */ }
    cwd = cwd || process.env.CLAUDE_PROJECT_DIR || process.cwd();
    const cli = findOnPath('graphify', process.env);
    const lock = path.join(cwd, 'graphify-out', '.polyphony-building');
    let lockAge = null;
    try { lockAge = Date.now() - fs.statSync(lock).mtimeMs; } catch { /* no lock */ }
    const res = decide({ cwd, env: process.env, exists: fs.existsSync, cli, lockAge });
    if (res.action === 'skip') return;
    if (res.action === 'build') {
      try { ignoreGraphOut(cwd); } catch { /* ignoring is best effort; the build still runs */ }
      fs.mkdirSync(path.dirname(lock), { recursive: true });
      fs.writeFileSync(lock, String(Date.now()));
      // Detached: the session never waits on the build. The lock expires on its own if the build fails.
      spawn(cli, ['update', '.'], { cwd, detached: true, stdio: 'ignore', windowsHide: true, shell: /\.(cmd|bat)$/i.test(cli) }).unref();
    }
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: res.context } }));
  } catch {
    // Never block a session because the gate failed.
  }
});
