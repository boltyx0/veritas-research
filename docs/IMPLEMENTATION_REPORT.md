# VERITAS 0.1.0 implementation report

**Disposition: local release candidate.** The executable integrity contract and Windows distribution path have test evidence. The research-quality claim remains open. This release has no measured advantage over vanilla Claude on factual accuracy, citation entailment, abstention, or usefulness.

Test date: 2026-12-06 UTC. Host: Windows 10.0.26300, Node.js v24.15.0, Claude Code 2.1.332. Package SHA-256: `d5765a8391f482b8e02ef9911015840b212f1012e078c10ce8ec37683a9ddc1e`. The archive contains 16 plugin files. Each member was compared byte-for-byte with the distribution source. The sidecar identifies this exact archive. Extracted content is the reproducibility contract across archiver versions. [Plugin ZIP](../dist/veritas-research-0.1.0.zip) · [Archive checksum](../dist/veritas-research-0.1.0.zip.sha256)

## Deliverables and decisions

| Status | Deliverable | Evidence or scope |
|---|---|---|
| IMPLEMENTED | Six-mode native skill, eight-stage workflow and optional read-only reviewer | `plugins/veritas-research/skills/research` and `agents/evidence-reviewer.md`. Explicit commands and intent-based activation enabled. |
| VERIFIED | Local plugin and marketplace structure | Installed CLI strictly validated both manifests. Native plugin details listed one skill and one agent. |
| TESTED | Versioned JSON ledger, deterministic serialization, quotation verification, numerical checks and strict export | Tests cover degraded captures, missing references, quote boundaries, exact Unicode offsets, digest changes, stale approvals, arithmetic and a zero-byte failed export. |
| IMPLEMENTED | Evaluation harness, comparison protocol, budgets and human review | Fixed-evidence A/B/D/E/F adapters, per-arm repair/review controls, optional trigger trials, raw streams, gold isolation, blind review with agreement and paired effects. Offline scoring and data handling exercised. |
| VERIFIED | Corpus structure | 130 tasks in 26 disjoint scenario families, 75 original frozen sources, 19 deliberately unanswerable tasks. Each split has 60 research tasks plus five non-activation controls. Fixture and split checks passed. |
| IMPLEMENTED | External evaluation routes | Six live prompts with independent cutoff and capture protocol. Local SimpleQA CSV adapter with a separate key and an adapted exact-match grader. |
| TESTED | Synthetic source-only forward test in a separate Codex context | The reviewer corrected 50%→60% to 10 percentage points / 20% relative, identified the syndicated wire, and restricted the conclusion to the opt-in panel. This is one instruction-following smoke test. |
| NOT_TESTED | Research quality, cross-platform behavior and public distribution | See qualification table below. |

The marketplace and plugin occupy separate directories so a marketplace install excludes grading keys. The verifier uses Node built-ins with zero npm dependencies. It delegates upstream acquisition to authorized host tools, accepts bounded plain-text captures and handles unexportable summaries explicitly. SOURCE-ONLY checks a declared source set. OFFLINE acquisition and provenance declarations still rely on host configuration and operator behavior. The strict boundary applies at local export. [Architecture](ARCHITECTURE.md) · [Source traceability and competitor comparison](RESEARCH_FOUNDATION.md) · [Threat model](../SECURITY.md)

## Actual executions

**73/73 tests passed** with zero failures, skips or cancellations. Node's test runner reported 946.55 ms in the archived acceptance run. Covered suites include CLI and arithmetic behavior, adversarial inputs, the corpus, installation collisions and recovery of prior copies, public adapters, score aggregation and blinded review round trips. Generated harness-unit records are confined to test temp directories. They supply no model benchmark results. Syntax, code hygiene, dependency checks, manifests and relative skill references passed. [Acceptance receipt](../benchmarks/windows-acceptance.json)

The offline control benchmark classified the same 23 curated ledgers with three checkers. An expected outcome is PASS, FAIL or DEGRADED. Each case ran 12 times for timing. The 276 checks per arm are repeated executions on 23 cases.

| Checker | Expected outcomes matched | Time for 276 checks |
|---|---:|---:|
| Source record existence alone | 5 / 23 | 0.106 ms |
| Quote substring alone | 9 / 23 | 0.074 ms |
| Strict ledger validator | 23 / 23 | 206.445 ms |

All eight deliberately broken reference cases and all six deliberately mismatched quotation cases were rejected by strict validation. The strict checker averaged 0.748 ms per check in this local run. The two simplified controls operate in memory; the strict checker also reads a capture file. These are chosen failure modes and implementation timings. They cannot estimate field error rates. The scope-overgeneralization control passed because its stored numbers, exact passage and review binding were internally consistent. Only semantic review could challenge the claim about all households. Deterministic runs made zero billable model calls. [Case-level benchmark results](../benchmarks/windows-integrity.json) · [Benchmark source](../benchmarks/integrity.mjs)

## Installation and live-model qualification

| Status | Surface | Observed outcome |
|---|---|---|
| VERIFIED | Windows marketplace lifecycle | Added local catalog, installed, enumerated, checked details, refreshed catalog, ran current-version update, uninstalled and removed catalog in a disposable profile. The final inventory excluded the plugin. Lifecycle probe took 5.80 s. |
| VERIFIED | Discovery of plugin directory, ZIP, user skill and project skill | All four appeared in both skill and slash-command inventories of real CLI sessions. The sterile clients returned authentication errors after initialization. Discovery took roughly 3.1 s per layout. |
| TESTED | Standalone install/update/remove and collision | File-copy utility exercised in both directory layouts. A pre-existing managed install blocked a fresh install, and old content survived explicit update/removal in backups. |
| FAILED | Initial strict packaging checks | Missing author and catalog description were corrected and revalidated. The directory profile advised an optional icon. No public catalog submission was attempted. |
| FAILED | Initial standalone inventory probe under bare mode | Clean normal-mode probes subsequently discovered both standalone layouts. Bare-mode local plugin loading succeeded. |
| BLOCKED | Explicit native answer generation | A separate signed-in development smoke submitted one fictional source-only question to Sonnet 4.6. The plugin was registered. Six API retries preceded the 25.028 s timeout. No final answer, tokens, billing, or diagnostic HTTP status was returned. |
| NOT_TESTED | Native automatic activation/non-activation | The signed-in smoke stopped after its first transport failure. No natural-language selection score is available. |
| NOT_TESTED | Linux, macOS, Node 22 and older Claude versions | CI matrix supplied for three operating systems and two Node major versions. Only the Windows/Node 24 environment ran locally. |
| NOT_TESTED | Version-to-version public upgrade, remote marketplace, public release | Local current-version update succeeded. Public distribution requires owner approval. |

The timeout establishes a failed attempt. Its cause and account charge are unknown. The normal profile reported an active claude.ai login. The isolated benchmark adapter requires an authorized API key, which was absent. [Native smoke receipt](../benchmarks/windows-native-smoke.json) · [Windows lifecycle and discovery receipt](../benchmarks/windows-acceptance.json)

## Benchmark decisions and remaining blockers

A, B, D, E and F have **NOT_TESTED** model outcomes on the original corpus. C is **BLOCKED** pending a suitable license and safe execution review. The live-web cohort, external SimpleQA execution, third-party replication, expert adjudication, model-judge bias studies and sustained budget behavior are **NOT_TESTED**. No official public benchmark score, confidence interval for model quality, or statistically supported improvement is available.

The held-out plan selected 60 research tasks and five executable arms. At $0.30 per task-arm its nominal CLI allocation is $90. The illustrative $16.38–$18.72 primary-run estimate assumes 8k input and 1k output tokens per invocation and standard Sonnet 4.6 rates; real lengths, caching and provider billing vary. The longest frozen task contains a 100,650-byte source. Estimated model costs are separate from measured local timings and unreported smoke billing. The 95% semantic citation targets, unsupported-claim effect and usefulness guard are preregistered and unevaluated. [Protocol and costs](../evals/README.md) · [Thresholds](../evals/PREREGISTRATION.md)

## Security and engineering findings

A separate read-only review found that a changed claim could inherit an obsolete review and that a numeric operand could match part of a comma-grouped or signed quantity. The corrected verifier binds approvals to a canonical snapshot and accepts complete supported-format numeric spans. Regression tests cover both. The reviewer packet now includes neutral claim-to-passage mappings, and strict text export includes the checked formula, contrary-evidence disposition, version, access and lineage where supplied.

The tool checks local bytes, record consistency and declared review state. A shared digest detects changes; it cannot establish authorship. Upstream HTTP success, redirect history, DOI registration, jurisdiction, applicable law, source independence, statistical methodology, semantic support and whether unrecorded claims were omitted still require separate evidence. Reused text/URL/lineage flags are partial duplicate detectors. A forged source and a fabricated review can agree. Every ledger author and verifier workspace must be trusted to respect declared scope and retention.

Frozen E/F use a common benchmark answer envelope and subset of the runtime checks. They do not exercise the full interactive ledger lifecycle. The closed corpus overrepresents short answers, its keys are public outside sealed trial contexts and its reviewer/author process was internal. The live track requires operator capture and blind grading. Two to three model turns, native subagent behavior, host permissions and actual publication workflows still need end-to-end qualification.

## Reproduction and next decision

Run these from the repository root:

```sh
node tools/check.mjs
npm test
node benchmarks/integrity.mjs
node tools/package.mjs
node tools/install-smoke.mjs
node tools/discovery.mjs
node tools/acceptance.mjs
claude --plugin-dir ./dist/veritas-research-0.1.0.zip
```

Inside that last session use `/veritas-research:research standard QUESTION`. The local catalog equivalent is `claude plugin marketplace add .` followed by `claude plugin install veritas-research@veritas-local`. Reproduce the score plan without a model call using `node evals/run.mjs --arm A,B,D,E,F --split heldout`. Exact paid pilot, held-out, repeat, trigger and blind-grading commands are in the evaluation guide. [Install and troubleshoot](INSTALLATION.md) · [Evaluation commands](../evals/README.md)

Restore native model connectivity and approve an API-backed budget before the five-arm trial. Start with the development pilot, confirm trace integrity and held-out isolation, freeze the chosen provider/model and obtain independent human graders. Run cross-platform CI and review the working name and provisional license before approving any public distribution.
