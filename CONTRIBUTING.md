# Contributing

Each kind of information has one home; link to it rather than repeating it.

| Location | Holds |
| --- | --- |
| Code comments / TSDoc | Why a non-obvious line exists; a short contract on an export whose name and types do not say enough. Not here: history, PR numbers, plan references or restating code. |
| Tests | Behavior rules: the spec that runs. Not here: prose copies of tested behavior. |
| `.env.example` | Variable names, one-line comments and `##` headings linking setup docs. Not here: setup steps. |
| `README.md` | What the app is, quick start, one-line env var table, check commands and doc links. Not here: setup procedures, design or status. |
| `docs/vision.md` | Why, who the app is for, non-goals and principles. Not here: features or status. |
| `docs/architecture/<area>.md` | How a shipped area fits together and why: flow, data ownership, decisions, rejected options and known limits. Not here: function detail, PR history, schedules or status. |
| `docs/runbooks/<task>.md` | Steps done by hand, such as AWS setup, deploy, live checks, cutover and rollback. Not here: reasons beyond one line. |
| `infra/README.md` | What the CDK package is, its offline commands and export format. Not here: account setup or deploy steps. |
| `plan/features.md` | The one status tracker and Manual steps. Not here: design detail. |
| `plan/<feature>.md` | For features not Done: goal, open decisions, remaining steps and risks. Delete when Done. Not here: shipped work. |
| PR descriptions / git history | What changed and why for that change. Not here: copied reference docs. |
| `data/srd-5.2.1/NOTICE.md` | Licensing and SRD attribution. Not here: architecture. |
