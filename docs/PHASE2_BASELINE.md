# Baseline preserved for qualification

Initial checkout was clean on main, tracking origin/main at `1cf17001b02b511ca0398528dc2a0fa2448e9c62`. On 2026-12-06 UTC the original `npm test` passed 73/73 with zero skipped in 881.7654 ms on Windows with Node v24.15.0. The original benchmark, preregistration, corpus, ZIP, earlier receipts and failed native run remain available by this Git object. Reproduce without mixing working-tree edits with the baseline using `git worktree add --detach ../veritas-baseline 1cf1700`, then run `npm test` and `node benchmarks/integrity.mjs` in that directory.

| Object | Baseline identity |
|---|---|
| Plugin ZIP 0.1.0 SHA-256 | `d5765a8391f482b8e02ef9911015840b212f1012e078c10ce8ec37683a9ddc1e` |
| evals/PREREGISTRATION.md file SHA-256 | `ed6eb5343c3783f55b1e2c300941cb6dfc6a1d8c9594be1b2e170e18ec20c9ea` |
| Corpus 1.0.0 manifest file SHA-256 | `28ea1e790d0aa5c3e56e11d1c588182e8c24f5566083d22543fbe1ea33a1e4d` |
| Quality baseline | A/B/D/E/F model results absent, C excluded. 23/23 original deterministic integrity outcomes matched. |
| Hosted CI | Run 47620404062 for 1cf1700 concluded Success. Workflow used Windows, Ubuntu, macOS × Node 22/24, six action-runtime warnings and two macOS queue notices. |

Phase 2 changes to the product and the evaluation adapter are new revisions. The original thresholds still belong to the preregistered experiment. The published held-out split is now a regression resource. Its keys have already circulated. [Hosted CI evidence](https://github.com/boltyx0/veritas-research/actions/runs/47620404062) · [Original preregistration](../evals/PREREGISTRATION.md)
