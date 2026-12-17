<!-- Written by llm-harness: rewritten at each run start and finish; edits are lost. -->
# Christmas Fireplace: Design

A browser tech demo built entirely by a local language model from the
owner's design document (`DESIGN.md`), with
[llm-harness](https://github.com/yegct/llm-harness) orchestrating the work: the model planned
it, wrote its own checks, implemented, reviewed and replanned, task by
task.

**Live demo:** <https://yegct.github.io/fireplace/> (the CDN build,
`build/cdn/index.html`, served by GitHub Pages; it loads three.js from a CDN).

## This run

- Branch `qwen4-35b/run-1`; implementation model `aillm/qwen4-35b`, every other session `aillm/qwen4-35b`; harness 057b8ad.
- **Finished** 2026-12-15 16:39 MDT. The demo is `build/index.html`: open it in a browser. To share it, `build/cdn/index.html` is a much smaller copy that loads three.js from a CDN (so it needs an internet connection). The run report is `run/report.md`; the model's chosen views are in `showcase/`.

## How the source is put together

- `src/main.js` is the entry point. The build follows its imports (and
  three.js) and bundles everything into one self-contained HTML file.
- `src/index.html` is only a template: the page skeleton, with the marker
  `<!-- HARNESS:BUNDLE -->` where the bundled script goes. It rarely
  changes, and it never lists the scripts itself.
- `harness build` writes `dist/index.html` (not committed), and a copy
  that loads three.js from a CDN instead to `dist/cdn/index.html`. At the
  end of a run the final build is copied to `build/index.html`, and its
  CDN copy written to `build/cdn/index.html`.

## Where things are

| Path | What it is |
|---|---|
| `DESIGN.md` | The owner's design document (the model may not change it). |
| `approach.md` | The model's technical approach and its definition of "done". |
| `worklist.md` | The pending tasks (done tasks are not listed). |
| `tasks/<id>/` | Everything about one task: plan, locked checks, attempt logs and patches, check disputes, verdicts, screenshots. |
| `run/state.tsv` | The runner's event log: what happened when. |
| `run/status.md`, `run/report.md` | Where the run stands; the report at each pause and at the end. |
| `run/lessons-to-add.md` | Lessons the model marked as facts about the machine, for the harness's machine profile (only when there are any). |
| `run/live.json` | Live statistics of the session in progress (not committed). |
| `questions.md` | The model's questions to the owner, each with the default it is going with. |
| `LESSONS.md` | Platform facts the model learnt during the run. |
| `feedback/` | The owner's notes, once the runner has picked them up from `inbox/`. |
| `inbox/` | Where the owner leaves notes (not committed; see `inbox/README.md`). |
| `showcase/`, `build/` | The model's chosen views, and the final build (with its CDN copy in `build/cdn/`). |
| `AGENTS.md` | The rules every model session follows (written by the harness). |
| `logs/`, `scratch/`, `dist/`, `archive/` | Not committed: session logs, throwaway files, builds; earlier runs' copies in `archive/`, one `<run>.tar.xz` each (locked: `chmod 700 archive` to look). |

The harness's own README is its operating manual: starting runs, notes,
pauses, reopening a finished run for tweaks, and how git is used.
