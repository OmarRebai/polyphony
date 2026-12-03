#!/usr/bin/env node
// SessionStart hook: inject the polyphony rules (RULES.md) into every session, in place of a global CLAUDE.md.
// Self-test: node inject-rules.js --self-test

const fs = require('fs');
const path = require('path');

const RULES = path.join(__dirname, '..', 'RULES.md');

function output(rules) {
  return JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: rules } });
}

if (process.argv.includes('--self-test')) {
  const assert = require('assert');
  const out = JSON.parse(output(fs.readFileSync(RULES, 'utf8')));
  assert.strictEqual(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.ok(out.hookSpecificOutput.additionalContext.includes('Skill routing across plugins'));
  console.log('ok');
  process.exit(0);
}

try {
  process.stdout.write(output(fs.readFileSync(RULES, 'utf8')));
} catch {
  // Never block a session because the rules file is missing.
}
