# VERITAS — Evidence-Driven Research Mode

VERITAS is a local release candidate for investigating factual questions with Claude Code. It connects material claims to passages, records conflicting evidence, checks quotations and calculations against local text, and produces a strict plain-text report. It supports general and specialist research without a database, service or additional model subscription. Upstream model access is still required to use Claude interactively.

## Try the plugin

From this repository, launch a session with the local plugin. The second line is entered **inside Claude Code**.

```sh
claude --plugin-dir ./plugins/veritas-research
```

```text
/veritas-research:research source-only Using the two supplied notices, which effective date applies and why?
```

Use `quick`, `standard`, `deep`, `audit`, `source-only` or `offline` before the question. The standalone skill uses `/research` with the same arguments. Selection from natural-language research intent depends on the host and model. [Installation and troubleshooting](docs/INSTALLATION.md) · [Mode guide](plugins/veritas-research/skills/research/references/modes.md)

## Try a strict export without a model

Node.js 22+ is sufficient. Run from the repository root. The output should contain a 25% increase in completed forms, the cited monthly counts, an explicit limitation on panel coverage and the self-review method.

```sh
node plugins/veritas-research/skills/research/scripts/veritas.mjs export plugins/veritas-research/skills/research/examples/ledger.json plugins/veritas-research/skills/research/examples
```

A strict export validates captured text, relationships, arithmetic and review-record consistency. Source identity, the completeness of the research, and the meaning of quotations still require judgment. For example, an exactly reproduced panel result can be generalized incorrectly to an entire population. [Verification contract](docs/ARCHITECTURE.md) · [Ledger format and worked example](plugins/veritas-research/skills/research/references/ledger.md)

## Evaluate the release

```sh
node tools/check.mjs
npm test
node benchmarks/integrity.mjs
node evals/run.mjs --arm A,B,D,E,F --split heldout
```

The last command prints a plan. The evidence for this release, including the cases where simplified checks accepted invalid evidence, is in the [implementation report](docs/IMPLEMENTATION_REPORT.md). Model-level improvements in correctness, usefulness and coverage remain unmeasured. [Evaluation instructions](evals/README.md) · [Frozen corpus](evals/data/README.md) · [Preregistered thresholds](evals/PREREGISTRATION.md)

## Repository layout

| Path | Contents |
|---|---|
| `.claude-plugin/` | Local marketplace |
| `plugins/veritas-research/` | Redistributable plugin containing the skill, reviewer, schema, utilities and example |
| `evals/` | Frozen packets, examiner records, grading, paid-run adapter and live track |
| `benchmarks/` | Deterministic comparison and measured output |
| `tests/`, `tools/`, `.github/workflows/` | Regression checks, installation probes, packaging checks and CI |
| `docs/` | Research foundation, architecture, installation and release findings |

The research foundation identifies official guidance and original engineering choices. The threat model describes where trust enters the workflow. The working title and Apache-2.0 license remain subject to owner approval before distribution. Independently authored project. [Research foundation](docs/RESEARCH_FOUNDATION.md) · [Security](SECURITY.md) · [Attribution](docs/ATTRIBUTION.md)
