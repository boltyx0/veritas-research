# Evaluation harness audit

On 2026-12-06, a separately delegated Codex agent traced trial selection, packet construction, child-process options, scoring, blinded review and billing from checkout `1cf17001b02b511ca0398528dc2a0fa2448e9c62`. Six targeted regression tests initially failed on the original four evaluation modules. A seventh probe reproduced cross-invocation filesystem state before the directory fix. The final targeted suite passed 16/16 on Windows with Node v24.15.0, including six existing tests and ten new ones.

The tests run the normal evaluation and scoring entry points with a local replacement for the Claude child process. That replacement returns scripted events and blocks every unexpected child command. Its API-key string and reported charges are synthetic. The reviewer used zero provider invocations, human annotations or network requests. [Regression suite](../tests/phase2-eval.test.mjs)

## Reproductions and corrections

The baseline locations below refer to the preserved commit. The named functions and fields locate the corrections in the working tree.

| Baseline location | Observation | Correction and regression |
|---|---|---|
| `evals/run.mjs:75`, `:106` | The first call returned, then the process exited during the second call. The directory contained only the plan. Scoring could count the attempted arm as missing and lose its reported charge. | `put` flushes a temporary file and renames it in the same directory. Each dispatch is preceded by an `IN_PROGRESS` record with prompt and arguments. The runner persists each return before the next call. The termination fixture retains one synthetic $0.02 charge, one outstanding call and one unstarted arm. |
| `evals/run.mjs:31`, `:50` | Version discovery inherited the host environment and working directory. Model invocations reused the same home, project and config. A synthetic marker written by the first arm-F invocation was visible to the reviewer. | Preflight uses an isolated directory and a stripped environment. Each `invoke` creates a fresh home, project and configuration. Only the explicit review or revision packet carries trial state across processes. |
| `evals/protocol.mjs:14`, `evals/run.mjs:92` | An extra source property appeared in the public packet. An unparseable prior answer containing a private canary appeared verbatim in the reviewer prompt. | `taskPacket` selects source ID, title and text. `reviewerClaims` selects answer, abstention, finding text, source IDs and quotations, or returns null for an unparseable answer. The researcher still has its original response for revision. All synthetic runner invocations also execute with a guard against opening the examiner key. |
| `evals/run.mjs:57`, `:61` | A successful result with no assistant events counted as an observed non-activation and zero tool calls. | Missing assistant telemetry yields null. A trace with only an assistant text block yields an observed negative, and an observed namespaced skill call yields a positive. Tests exercise all three cases and inspect precision and recall denominators. |
| `evals/run.mjs:77`, `:108`, `evals/metrics.mjs:20` | A negative reported cost allowed the batch to continue. Partial billing from a multi-call trial could disappear from the aggregate. The next call's static ceiling could exceed the remaining balance after an unexpectedly expensive call. | `invoke` treats negative and nonfinite charges as unknown and stops the batch. The next call cap uses the remaining whole cents. `aggregate.billing` publishes the reported subtotal, measured and unknown call counts, and a total only when every recorded call has a valid charge. Raw CLI output retains the original billing field. |
| `evals/score.mjs:39`, `:47` | Changing a one-case plan to zero cases produced a negative missing count. Two runs with identical revision labels had interchangeable trial records. | The scorer checks case IDs, eligibility, distinct arms and cases, repeat range, statuses and planned counts. New plans and rows carry a matching run UUID. Every score identifies its scoring-code revision and gives per-arm planned and missing counts. |
| `evals/score.mjs:14`, `:58` | A reviewer could award full usefulness and required-facet credit to a failed delivery, contrary to the scoring guide. | New examiner keys record delivery state. `readSheet` enforces zero usefulness and zero satisfied facets against a positive facet denominator for failed delivery. The regression changes the reviewer copy's delivery flag to demonstrate the examiner key governs this check. |

### Counting an interrupted cohort

Read `planned_trials`, `recorded_trials`, `unfinished_trials` and `missing_trials` together. An unfinished frozen trial has an attempted row and contributes zero to delivered-answer accuracy. Missing rows identify unstarted or unobserved trial slots. The numerator and denominator for each reported rate remain available. An outstanding call means a dispatch was prepared and a final provider receipt is unavailable. Its actual charge can only be reconciled with provider billing. A running directory can change during scoring. Score an inactive directory or a saved snapshot for a final report.

The paired estimator still matches case ID and repetition across arms, averages observed pair differences and resamples scenario families with the original seed and 2,000 draws. A missing partner removes that pair from the comparison. A single family yields a point estimate with a null interval. Blinded annotation still requires two independent people. A reviewer ID alone cannot establish independence.

### Compatibility and limits

Existing run files and the preregistration remain unmodified. Legacy cohorts lack the run UUID. Legacy examiner keys lack the delivery-state flag. Those cohorts retain weaker provenance checks when scored with the newer reader. The scorer revision distinguishes a fresh analysis from an archived score. Recover the historical scoring implementation from the preserved commit to reproduce an older published result.

An isolated child directory controls accidental local context under the documented tool restrictions. The public gold fixture remains in the repository and may have circulated before a trial. These fixtures do not measure contamination, model quality, provider billing, host-level containment or reviewer independence. Use separately procured holdouts and independently completed review sheets for confirmatory research.

## Distribution findings referred to the release review

| Baseline location | Independent evidence |
|---|---|
| `tools/package.mjs:35`, `:43` | In a temporary copy, replacing the sidecar with `controlled-invalid-checksum` and running the packager returned 0 and silently rewrote the expected digest. The unchanged archive hashed to `d5765a8391f482b8e02ef9911015840b212f1012e078c10ce8ec37683a9ddc1e`. |
| `tools/standalone.mjs:11` | Selecting a nonexistent target parent inside a temporary copy of the distribution caused a rejection with exit 1 after creating that directory inside the source. |
| `tools/standalone.mjs:28`, `tools/discovery.mjs:9` | The installation marker and discovery ZIP filename both hard-coded 0.1.0. Code inspection identified a maintenance defect on release upgrades. |
| `.github/workflows/ci.yml:18` | The original six-platform/runtime job invoked syntax checks, tests, dry planning, deterministic integrity and conditional native validation. The workflow did not verify the packaged ZIP or checksum. Hosted results for subsequent revisions require their own workflow receipt. |

## Reproduce locally

```sh
node --test tests/evaluation.test.mjs tests/phase2-eval.test.mjs
node evals/run.mjs --arm A,B,D,E,F --split heldout
```

The first command runs offline fixtures. The second prints the plan without executing a trial. The five-arm plan selects 60 cases and 300 trial slots. The original release and evaluation thresholds are identified in the baseline record. [Baseline preservation](PHASE2_BASELINE.md) · [Original preregistration](../evals/PREREGISTRATION.md)
