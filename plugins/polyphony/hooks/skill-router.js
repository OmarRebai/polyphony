#!/usr/bin/env node
// UserPromptSubmit hook: keyword-match the prompt and inject a one-line skill hint.
// Advisory only; the routing rules live in ~/.claude/CLAUDE.md ("Skill routing across plugins").
// Self-test: node skill-router.js --self-test

const ROUTES = [
  [/\b(commit (message|msg)|write (a |the )?commit)\b/i, 'caveman:caveman-commit'],
  [/\b(review (comments|feedback)|address (the )?(review|comments)|reviewer (said|asked|wants))\b/i, 'superpowers:receiving-code-review'],
  [/\b(bug|crash\w*|exception|stack ?trace|regression|flaky|intermittent|broken|not working|doesn'?t work|fails?|failing|failed)\b/i, 'superpowers:systematic-debugging (known location: ponytail rules + regression test)'],
  [/\b(flaky|intermittent\w*|race condition|incident|outage|data loss|corrupt\w*|debug duel)\b/i, 'debug duel candidate: see RULES "Debug duel" (high impact: ask first)'],
  [/\b(review|code review|pull request|PR)\b/, 'ponytail:ponytail-review (large work before merge: superpowers:requesting-code-review)'],
  [/\b(migrat\w*|schema change|upgrade (the )?(dependency|dependencies|package|framework))\b/i, 'caveman:migration'],
];
// Only unambiguous keywords live here; all other routing (size gate, refactor, docs...) is decided by CLAUDE.md.

// App-injected blocks (task notices, reminders) arrive inside the prompt; their words must not trigger hints.
const INJECTED = /<(task-notification|system-reminder|desktop-app-activity)\b[\s\S]*?<\/\1>/g;

function route(prompt) {
  if (typeof prompt !== 'string' || prompt.trim().startsWith('/')) return [];
  prompt = prompt.replace(INJECTED, '');
  const hits = [];
  for (const [re, skill] of ROUTES) if (re.test(prompt) && !hits.includes(skill)) hits.push(skill);
  return hits.slice(0, 2); // shortcut: first 2 matches only, raise if hints get cut off
}

if (process.argv.includes('--self-test')) {
  const assert = require('assert');
  assert.deepStrictEqual(route('/caveman status'), []);
  assert.deepStrictEqual(route('how are you'), []);
  assert.strictEqual(route('write a commit message')[0], 'caveman:caveman-commit');
  assert.ok(route('the login test is failing')[0].startsWith('superpowers:systematic-debugging'));
  assert.ok(route('review my PR')[0].startsWith('ponytail:ponytail-review'));
  assert.strictEqual(route('migrate users table')[0], 'caveman:migration');
  assert.ok(route('the export test is flaky')[1].startsWith('debug duel candidate'));
  assert.ok(route('prod incident: orders corrupted')[0].startsWith('debug duel candidate'));
  assert.ok(!route('the login test is failing').some((h) => h.startsWith('debug duel')));
  for (const p of ['refactor the parser', 'where is the auth handler', 'change the pairing flow', 'create a new settings screen']) {
    assert.deepStrictEqual(route(p), [], p); // dropped routes: CLAUDE.md decides
  }
  assert.deepStrictEqual(route('Yes, stop server\n<task-notification><status>failed</status></task-notification>'), []);
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  try {
    const hits = route(JSON.parse(input).prompt);
    if (!hits.length) return;
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: `Skill hint: ${hits.join(' | ')}. Advisory; follow CLAUDE.md "Skill routing across plugins".`,
      },
    }));
  } catch {
    // Never block a prompt because the router failed.
  }
});
