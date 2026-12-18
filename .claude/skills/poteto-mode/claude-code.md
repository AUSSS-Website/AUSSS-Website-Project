# pstack in Claude Code

pstack was written for Cursor. In this project it runs in Claude Code, so read its Cursor terms this way, in `SKILL.md`, the playbooks and the other pstack skills.

| pstack says | Here |
|---|---|
| `Task` tool, Task subagent, Project worker | the Agent tool |
| `generalPurpose` | `general-purpose` |
| readonly subagent | an agent told to change no files, or the `Explore` type for searches |
| cloud agent, `environment: "cloud"`, `cloud_base_branch` | a background agent with `isolation: "worktree"` when it writes |
| `AskQuestion` | `AskUserQuestion` |
| `create-skill` | the `anthropic-skills:skill-creator` skill |
| `/deslop` | the `simplify` skill |
| `control-ui`, `control-cli` | the `run` skill; for this site, headless Playwright as in `scripts/page-walk.mjs` |
| the `agent-transcripts/` directory | `~/.claude/projects/<slug>/<session id>.jsonl`, where `<slug>` is the workspace path with every character that is not a letter or digit turned into `-`. Read only this workspace's folder |
| `~/.cursor/rules/pstack-models.mdc` | `.claude/rules/pstack-models.md` |
| a model slug with an effort, such as `claude-opus-5-5-xhigh-fast` | `model: opus` with `effort: xhigh` |
| another vendor's model | not available. Arena skips its judge. Elsewhere use a different Claude model from the one that did the work, and say that Claude reviewed Claude |
| `.cursor/worktrees/` | `.claude/worktrees/` |
| `origin` CLI, Bugbot, Automations, Custom Modes | not available. Skip the step and say so in one line |

## This project's rules come first

Nothing goes to GitHub during a session. The push guard (`.claude/hooks/guard-push.mjs`) refuses pushes, PR and issue writes and workflow reruns until the user types `/wrap-up`. Where a playbook opens, updates or lands a PR, commit locally, draft the text in the session's scratchpad as `pr-<name>-body.md`, and report that it waits for `/wrap-up`. The user merges PRs. Never create the guard's marker file to get past it.
