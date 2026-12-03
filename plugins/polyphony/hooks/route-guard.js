#!/usr/bin/env node
// PreToolUse hook (matcher Skill|EnterPlanMode|Agent|Task): one owner skill per phase.
// Denies non-owner skills/tools the model picks itself and names the owner, so Claude redirects.
// Allowed anyway when the user's latest message names it. Planning without brainstorming: ask.
// Rules it backs: RULES.md "Owners", "Never invoke automatically". Self-test: node route-guard.js --self-test

const fs = require('fs');

const PLAN = 'superpowers:brainstorming, then superpowers:writing-plans';
// key: skill short name, or "tool:<Tool>" / "agent:<subagent_type>". names: words that count as the user naming it.
const ROUTES = {
  'tool:EnterPlanMode': { use: PLAN, names: ['plan mode'] },
  'agent:Plan': { use: PLAN, names: ['plan agent'] },
  'executing-plans': { use: 'superpowers:subagent-driven-development (plans always run with SDD)' },
  'lean-build': { use: `${PLAN} for large work; ponytail rules for small` },
  'surgical-patch': { use: 'ponytail rules + one regression test (known location), superpowers:systematic-debugging (unknown cause)' },
  'caveman-review': { use: 'ponytail:ponytail-review' },
  'agent:caveman:cavecrew-reviewer': { use: 'ponytail:ponytail-review', names: ['cavecrew-reviewer'] },
  'ponytail-gain': { use: 'nothing: run only when the user names it' },
  'caveman-setup': { use: 'nothing: run only when the user names it' },
  'caveman-discover': { use: 'nothing: run only when the user names it' },
  'caveman-evidence-review': { use: 'nothing: run only when the user names it' },
  'caveman-optimize': { use: 'nothing: run only when the user names it' },
  'caveman-manage': { use: 'nothing: run only when the user names it' },
};
// A real brainstorming run: Skill tool call or /brainstorming slash command. Plain mentions in chat don't count.
const BRAINSTORMED = /"skill":"(superpowers:)?brainstorming"|<command-name>\/?(superpowers:)?brainstorming<\/command-name>/;

const shortName = (s) => String(s || '').split(':').pop();

function routeKey(toolName, toolInput) {
  const i = toolInput || {};
  if (toolName === 'Skill') return shortName(i.skill);
  if (toolName === 'Agent' || toolName === 'Task') return `agent:${i.subagent_type || ''}`;
  return `tool:${toolName}`;
}

// Latest message the user typed (string content or text parts), skipping tool results and app-injected blocks.
function lastUserText(transcript) {
  const lines = String(transcript || '').trimEnd().split('\n');
  for (let n = lines.length - 1; n >= 0; n--) {
    let o;
    try { o = JSON.parse(lines[n]); } catch { continue; }
    if (o.type !== 'user' || o.isMeta) continue;
    const c = o.message && o.message.content;
    const text = typeof c === 'string' ? c
      : Array.isArray(c) ? c.filter((p) => p.type === 'text').map((p) => p.text).join('\n') : '';
    if (text.trim()) return text.replace(/<(system-reminder|task-notification|desktop-app-activity|agent-message)\b[\s\S]*?<\/\1>/g, '');
  }
  return '';
}

const out = (decision, reason) => ({
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: decision, permissionDecisionReason: reason },
});

function decide(toolName, toolInput, transcript) {
  const key = routeKey(toolName, toolInput);
  const r = ROUTES[key];
  if (r) {
    const said = lastUserText(transcript).toLowerCase();
    const names = (r.names || [key]).map((s) => shortName(s).toLowerCase());
    if (names.some((w) => said.includes(w))) return null; // user named it: allowed
    return out('deny', `polyphony routing: ${key.replace(/^tool:/, '')} is not used here. Use ${r.use}. To force it, the user names it in their message.`);
  }
  if (key === 'writing-plans' && typeof transcript === 'string' && !BRAINSTORMED.test(transcript)) {
    return out('ask', 'Planning without brainstorming in this session. Allow, or deny to brainstorm first.');
  }
  return null;
}

if (process.argv.includes('--self-test')) {
  const assert = require('assert');
  const user = (t) => JSON.stringify({ type: 'user', message: { role: 'user', content: t } });
  const result = JSON.stringify({ type: 'user', message: { content: [{ type: 'tool_result', content: 'lean-build' }] } });
  const tx = (...l) => l.join('\n');
  const decision = (r) => r && r.hookSpecificOutput.permissionDecision;

  assert.strictEqual(decision(decide('Skill', { skill: 'caveman:lean-build' }, tx(user('add export')))), 'deny');
  assert.ok(decide('Skill', { skill: 'superpowers:executing-plans' }, '').hookSpecificOutput.permissionDecisionReason.includes('subagent-driven-development'));
  assert.strictEqual(decision(decide('EnterPlanMode', {}, tx(user('add export')))), 'deny');
  assert.strictEqual(decision(decide('Agent', { subagent_type: 'Plan' }, tx(user('make a plan for export')))), 'deny');
  assert.strictEqual(decision(decide('Task', { subagent_type: 'caveman:cavecrew-reviewer' }, '')), 'deny');
  // user named it in latest message: allowed; named only earlier, or only in a tool result: denied
  assert.strictEqual(decide('Skill', { skill: 'caveman:lean-build' }, tx(user('use lean-build for this'))), null);
  assert.strictEqual(decide('EnterPlanMode', {}, tx(user('enter plan mode'))), null);
  assert.strictEqual(decision(decide('Skill', { skill: 'lean-build' }, tx(user('use lean-build'), user('now the next one')))), 'deny');
  assert.strictEqual(decision(decide('Skill', { skill: 'lean-build' }, tx(user('go'), result))), 'deny');
  assert.strictEqual(decision(decide('Skill', { skill: 'lean-build' }, tx(user('go <system-reminder>lean-build</system-reminder>')))), 'deny');
  // owners and unrelated tools pass
  for (const s of ['superpowers:subagent-driven-development', 'caveman:investigate-first', 'ponytail:ponytail-review']) {
    assert.strictEqual(decide('Skill', { skill: s }, ''), null, s);
  }
  assert.strictEqual(decide('Agent', { subagent_type: 'Explore' }, ''), null);
  // brainstorm gate (strings built by concatenation so this file doesn't match in a transcript)
  const B = 'superpowers:' + 'brainstorming';
  assert.strictEqual(decision(decide('Skill', { skill: 'superpowers:writing-plans' }, tx(user('plan it')))), 'ask');
  assert.strictEqual(decide('Skill', { skill: 'superpowers:writing-plans' }, `{"input":{"skill":"${B}"}}`), null);
  assert.strictEqual(decide('Skill', { skill: 'superpowers:writing-plans' }, undefined), null); // no transcript: allow
  console.log('ok');
  process.exit(0);
}

let input = '';
process.stdin.on('data', (c) => (input += c));
process.stdin.on('end', () => {
  try {
    const { tool_name, tool_input, transcript_path } = JSON.parse(input);
    const key = routeKey(tool_name, tool_input);
    if (!ROUTES[key] && key !== 'writing-plans') return;
    let transcript;
    try { transcript = fs.readFileSync(transcript_path, 'utf8'); } catch { /* deny still applies; ask skipped */ }
    const res = decide(tool_name, tool_input, transcript);
    if (res) process.stdout.write(JSON.stringify(res));
  } catch {
    // Never block a tool call because the guard failed.
  }
});
