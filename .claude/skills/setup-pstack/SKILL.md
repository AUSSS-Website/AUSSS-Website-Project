---
name: setup-pstack
description: Configure which models pstack uses per role and at what reasoning budget. Writes a project rule that overrides the skill defaults. Use for /setup-pstack.
disable-model-invocation: true
---

# Setup pstack

Write `.claude/rules/pstack-models.md`, a project rule that sets pstack's model and effort per role. Claude Code loads it in every session in this project.

## Steps

### 1. Load current state

The defaults are the rule shape in step 4. If `.claude/rules/pstack-models.md` exists, read it and treat its `budget` line and role values as the current choices. Drop a line whose role is not in step 4, and tell the user which.

### 2. Budget, map, and confirm

**(a) Ask for a budget** with `AskUserQuestion`. Offer these three options, and name the current budget when the rule records one. With no rule, say that `large` matches the skill defaults.

- `large — xhigh reasoning`
- `medium — high reasoning`
- `small — medium reasoning`

**(b) Apply it.** Start from the defaults, and on a re-run keep any model or list the user changed. `large` keeps each default effort, `medium` lowers it one step, and `small` two steps, on the ladder `xhigh` > `high` > `medium` > `low`. An effort at the bottom stays there.

**(c) Show the roles and confirm.** Show every role with its model and effort, and ask whether to accept or change specific roles. A value is a model the Agent tool accepts (`fable`, `opus`, `sonnet`, `haiku`) with an effort, or `inherit-parent`, which runs the role on the chat's model. For panel roles (`arena runners`, `interrogate reviewers`) the value is a list and one subagent runs per entry, so the list length sets the count. `arena cross-judge pool` is a list in order of preference. Arena skips its judge while every model is Claude, and uses the first entry when the user asks for a judge anyway.

### 3. Validate

Every value must be `inherit-parent`, or one of the four models with an effort from `low` to `xhigh`. If one is not, ask again.

### 4. Write the rule

Overwrite the whole file so re-runs stay idempotent. Shape:

```
# pstack model configuration

One line per role, used only by the pstack skills. Delete a line to fall back to the skill default. `inherit-parent` runs the role on the chat's model.

- budget: large (xhigh)
- feature, refactoring: opus xhigh
- bug-fix: opus xhigh
- perf-issue: opus xhigh
- hillclimb: opus xhigh
- judgment and prose: opus xhigh
- arena runners: fable high, opus high, sonnet xhigh
- arena cross-judge pool: opus high, sonnet xhigh
- swarm workers: opus high
- interrogate reviewers: fable high, opus high, sonnet xhigh
```

### 5. Confirm

Tell the user the rule was written and that it applies to new sessions. Re-running this skill updates it.

### 6. Offer the verification skills (optional)

If the project has no way to drive the real app for proof (a `verify-*` skill or an existing harness), offer `/create-verification-skill` once. If it has no skill that runs a model checker or a proof, offer `/create-formal-verification-skill` once. The user types the command. On no, move on.
