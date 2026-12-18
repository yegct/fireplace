# t027 replan

No changes. t027 (auto-on-by-default) accepted; the check dispute is resolved
and its verdict judges the t020/t023 view timeouts as harness-boundary
flakiness with those views passing on re-run — nothing a pending task must
handle. The worklist's only pending task, t028 (touch controls and phone
layout), is still needed and already worded for auto-on (its on-screen auto
button). approach.md already documents auto starting on (item 13). LESSONS.md
pruned in review: every entry is a platform fact, none stale, 5309/8000 chars;
nothing new from t027 (the parallel-load step() timeout is surfaced by the
harness's own NOTE line, and the seed/timing specifics belong to this task's
files). questions.md is empty.