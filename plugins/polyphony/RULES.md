# Global working agreements

- Make smallest change that solves task; reuse existing code, conventions before adding new.
- Ask clarifying question only when answer changes approach; else state assumption, proceed.
- Verify before declaring done: run project tests, build or linter when exist, report real results (incl. failures).
- Never push, merge or delete data unless asked.
- Never add "Co-Authored-By: Claude" (or any Claude/AI trailer or "Generated with Claude Code" line) to commit messages or PR descriptions.
- Never read or print secrets (.env files, keys, tokens).
- Keep replies short: no restating question, no recap of unchanged files.
- Send verbose work (test runs, log reading, doc fetching) to subagent; only summary returns.
- Put project-specific build, test, style rules in project's own CLAUDE.md, not here.

# Skill routing across plugins

Each task type has one owner skill. Invoke it yourself when trigger fits; don't wait for slash command. `route-guard` hook denies non-owner skills, plan mode and Plan agent, naming the owner: switch to it, don't retry. `Skill hint:` line from skill-router hook = suggestion: follow when fits, ignore when not.

## Size gate

- Trivial: 1-2 files, clear request, no open design choice. Use ponytail rules alone. No brainstorming, no plan doc, no worktree.
- Small with design choice (UI layout, state/flow change, API shape): do short brainstorm only (skill's small-change path, no builder check). No plan doc, no worktree.
- Large: 3+ files, unclear requirements, or new subsystem. Run `superpowers:brainstorming`, then `superpowers:writing-plans`, then always `superpowers:subagent-driven-development`. Use worktree in `.worktrees/` without asking.
- Before planning (plan mode, writing-plans) or editing code for non-trivial work, if brainstorming not run this session, ask once: "Short brainstorm first, or straight to plan?"

## Owners

- Bug, cause unknown, intermittent, or regression: use `superpowers:systematic-debugging`. Escalate to debug duel on a trigger (below).
- Bug at known location: use ponytail rules (grep callers, fix root cause once) plus one regression test.
- Tests: use `superpowers:test-driven-development` for bug fixes, large work. Small changes follow ponytail: one small test for non-trivial logic, none for trivial.
- Refactor without behavior change: use `caveman:safe-refactor`.
- Schema, data, API, protocol, config or dependency migration: use `caveman:migration`.
- Before claiming work done: run `superpowers:verification-before-completion`.
- Asked only to check/confirm something works: use `caveman:verify-and-stop`.
- Reviewing diff, commit or PR: use `ponytail:ponytail-review`. Before merging large work: run `superpowers:requesting-code-review`.
- Handling review feedback from others: use `superpowers:receiving-code-review`.
- Whole-repo audit, bloat, dead code: use `ponytail:ponytail-audit`. Listing deferred shortcuts: use `ponytail:ponytail-debt`.
- Commit message: use `caveman:caveman-commit`.
- Codebase questions, locating code ("where is X", "what calls Y", architecture): if `graphify-out/graph.json` exists, run `graphify query "<question>"` first (also `graphify explain "X"`, `graphify path "A" "B"`). Graph missing or not enough: `caveman:cavecrew-investigator` agent, or `caveman:caveman-explore` for cold-start orientation. Skip all when file known.
- 2+ independent tasks: use `superpowers:dispatching-parallel-agents`.
- Creating or editing skill: use `anthropic-skills:skill-creator`.

## Debug duel

Start every unknown-cause bug with one investigator (`superpowers:systematic-debugging`). Escalate to duel when any trigger holds:
1. Stuck: no root cause confirmed by a repro after first investigation, or 2 fixes failed.
2. Intermittent: flaky, timing, concurrency, environment-dependent.
3. Regression with no obvious culprit: bisect can't narrow it, or culprit commit is large.
4. High impact: prod incident, data loss or corruption, security, money. Ask me once first: "High impact — run duel?"
5. I ask for it ("debug duel").

Never duel: deterministic repro plus stack trace at exact line, known location, or fix testable in seconds.

Duel steps:
1. Dispatch 2 read-only subagents in parallel (no file edits): A runs `superpowers:systematic-debugging`, B runs `caveman:investigate-first`. Same brief to both. Each returns: root cause, repro steps, evidence, proposed minimal fix.
2. Judge evidence: run each repro yourself. Root cause that doesn't reproduce loses.
3. Both hold: pick smaller, safer fix with `ponytail:ponytail-review` criteria. Neither holds: report both findings to me, stop.
4. Implement winning fix with `superpowers:test-driven-development` (regression test first).

## Overrides of plugin rules

- Keep ponytail at level `full`.
- Visual companion pre-approved inside brainstorming: open without asking first time question is visual (UI layouts, screen flows, state machines, sequence/data-flow diagrams, side-by-side options). Keep text-only questions in terminal. Max 2-4 options per screen. Start `start-server.sh` with `--open` (opens default browser; set `BRAINSTORM_OPEN_CMD` to pick one).

## Never invoke automatically

`caveman:investigate-first` (except as duel investigator B), `caveman:surgical-patch`, `caveman:lean-build`, `caveman:caveman-review`, `caveman:cavecrew-reviewer`, `ponytail:ponytail-gain`, and Caveman Cloud skills (`caveman-setup`, `caveman-discover`, `caveman-evidence-review`, `caveman-optimize`, `caveman-manage`). Use only when I name them.