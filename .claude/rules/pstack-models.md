# pstack model configuration

One line per role, used only by the pstack skills. Delete a line to fall back to the skill default. `inherit-parent` runs the role on the chat's model.

- budget: medium (high)
- feature, refactoring: opus high
- bug-fix: opus high
- perf-issue: opus high
- hillclimb: opus high
- judgment and prose: opus high
- arena runners: fable medium, opus medium, sonnet medium
- arena cross-judge pool: sonnet medium, haiku medium
- swarm workers: sonnet medium
- interrogate reviewers: fable medium, opus medium, sonnet medium
