---
name: setup
description: Apply polyphony's recommended Claude Code settings (caveman mode, no AI attribution, .env read deny) and check graphify. Run only when the user types /polyphony:setup.
disable-model-invocation: true
---

# polyphony setup

Merge polyphony's recommended settings into a Claude Code settings file, with the user's consent. Change nothing else.

## 1. Pick the target

Ask once which file (skip if the user already said):

- **User** (default): `$CLAUDE_CONFIG_DIR/settings.json`, else `~/.claude/settings.json`. Applies to every project.
- **Project, shared**: `<repo>/.claude/settings.json`. Commit it so the whole team gets it.
- **Project, local**: `<repo>/.claude/settings.local.json`. This machine only.

## 2. Read and plan

Read the target (missing file means `{}`). Recommended values:

```json
{
  "env": {
    "CAVEMAN_DEFAULT_MODE": "ultracave",
    "SUPERPOWERS_DISABLE_TELEMETRY": "1"
  },
  "attribution": { "commit": "", "pr": "" },
  "permissions": { "deny": ["Read(./.env)", "Read(./.env.*)"] }
}
```

Merge rules:
- Add each missing key. Keep every key not listed here untouched.
- A key already set to a different value: list it as a conflict and ask keep or replace. Never replace silently.
- `permissions.deny`: union with the existing list, no duplicates.

Show the user the exact changes (added, conflicts, unchanged) in a short table. Ask for a go-ahead before writing.

## 3. Write and verify

- Write with the Edit or Write tool, keeping the file's existing formatting where possible.
- Verify it is valid JSON: `node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" "<file>"`. Invalid: restore the original content and report.

## 4. Check graphify

Run `graphify --help`. Missing: tell the user polyphony's graphify gate needs it and give the install command, `pip install graphifyy`. Don't run pip yourself. Present: report it ready.

## 5. Report

One short list: file written, keys added, conflicts and what was chosen, graphify status. Settings take effect after restarting Claude Code.
