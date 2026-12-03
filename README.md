# polyphony

Many skill plugins, one harmony. polyphony orchestrates Claude Code skill plugins so each phase of work has **one owner skill**: no overlap, no random picks between plugins that do the same job.

polyphony adds no skills of its own for the core workflow. It conducts these plugins and keeps their rules as written:

| Plugin | Author | Role in polyphony |
|---|---|---|
| [superpowers](https://github.com/obra/superpowers) | obra | design, plan, execute, debug, TDD, verify, finish branch |
| [ponytail](https://github.com/DietrichGebert/ponytail) | DietrichGebert | smallest-change coding rules, code review |
| [caveman](https://github.com/JuliusBrussee/caveman) | JuliusBrussee | terse output, refactor, migration, commit messages |

## Phase owners

| Phase | Owner |
|---|---|
| Design | `superpowers:brainstorming` |
| Plan | `superpowers:writing-plans` |
| Execute plan | `superpowers:subagent-driven-development` (always) |
| Small change | ponytail rules |
| Debug, cause unknown | `superpowers:systematic-debugging`, escalating to the debug duel |
| Refactor | `caveman:safe-refactor` |
| Migration | `caveman:migration` |
| Verify done | `superpowers:verification-before-completion` |
| Review a diff | `ponytail:ponytail-review` |
| Commit message | `caveman:caveman-commit` |

Full rules: [`plugins/polyphony/RULES.md`](plugins/polyphony/RULES.md).

## How it enforces

- **Route guard** (PreToolUse hook): when Claude picks a non-owner skill, plan mode or the Plan agent, the call is denied and the reason names the owner, so Claude switches. Naming the skill in your message lets it through. Asks before planning without brainstorming.
- **Rules injection** (SessionStart hook): loads `RULES.md` into every session.
- **Graphify gate** (SessionStart hook): every git project gets a [graphify](https://github.com/Graphify-Labs/graphify) code graph. No `graphify-out/graph.json`: runs `graphify update .` in the background (code AST only, no LLM, seconds on most repos) and adds `graphify-out/` to `.git/info/exclude`, so the repo's tracked files never change. Claude then answers codebase questions with `graphify query` first. Turn off: `/plugin configure polyphony@polyphony`, set `graphify` to false.
- **Skill hints** (UserPromptSubmit hook): one-line owner hint on clear keywords (commit, review, migrate, flaky...).
- **Debug duel**: for stuck, intermittent, unclear-regression or high-impact bugs, two read-only investigators (superpowers and caveman methods) run in parallel; the main session reproduces each root cause and picks the fix.

Every hook fails open: if it breaks, your tool call still runs. Each has a self-test: `node <hook>.js --self-test`.

## Install

Requires `claude`, `node`, `git`, and Python for graphify.

```sh
pip install graphifyy   # optional extra: graphify install --platform claude (adds /graphify for docs and images)
claude plugin marketplace add anthropics/claude-plugins-official
claude plugin marketplace add DietrichGebert/ponytail
claude plugin marketplace add JuliusBrussee/caveman
claude plugin marketplace add OmarRebai/polyphony
claude plugin install polyphony@polyphony
```

superpowers, ponytail and caveman install with it, each from its owner's marketplace (`superpowers@claude-plugins-official`, `ponytail@ponytail`, `caveman@caveman`). Already have any of them? polyphony uses your copy. Restart Claude Code.

Install at user scope only (the default). polyphony is a personal workflow layer: don't install it with `--scope project` or `--scope local`.

All four marketplaces must be added first: Claude Code installs a dependency from another marketplace only if that marketplace is already added. Skip one and polyphony installs but fails to load. Adding a marketplace you already have is harmless.

Upgrading from polyphony 0.3.0, which bundled `ponytail@polyphony` and `caveman@polyphony`? Uninstall those two after the install above, or both copies load.

The install notes `1 userConfig option not yet set`: that's the `graphify` option, and unset means on.

## Recommended settings (optional)

Plugins can't ship settings, so polyphony never changes yours on its own. Type `/polyphony:setup` in Claude Code: it asks which file (user, project shared, or project local), shows the changes, asks before writing, never overwrites a value you set, and checks graphify. Or merge this by hand into `~/.claude/settings.json` (all projects) or a repo's `.claude/settings.json` (one project):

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

- `CAVEMAN_DEFAULT_MODE`: tersest caveman output. Drop it to keep caveman's default.
- `attribution`: no AI trailer in commits and PRs.
- `permissions.deny`: Claude can't read `.env` files.

Teams: commit it as the repo's `.claude/settings.json`, or push it through managed settings so members can't weaken it. Caveman's status line comes from caveman's own installer.

## Limits

- Claude Code can't hide one skill of a plugin, so non-owner skills still appear in the skill list; the route guard only blocks their use.
- Slash commands you type yourself are never blocked.
- Plugins track upstream latest; their hooks run on your machine. Review updates if that matters to you.

## License

MIT
