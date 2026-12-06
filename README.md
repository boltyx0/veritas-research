# VERITAS

VERITAS is an open-source, evidence-driven research skill for Claude Code. It helps answer questions where the distinction between what a source says and what you can conclude from it matters. It combines claim-level evidence tracking, local citation and quotation checks, and a separate reviewer for questions of meaning.

**v0.2.0-rc.3 is an experimental prerelease.** Ordinary interactive research is available. Integrated native delivery of a strict, validated report remains experimental and unqualified.

## Install and try it

From a checkout of this version, load the plugin for one Claude Code session:

```sh
claude --plugin-dir ./plugins/veritas-research
```

If you have the release ZIP, run this from its download directory after checking its SHA-256 against the supplied checksum:

```sh
claude --plugin-dir ./veritas-research-0.2.0-rc.3.zip
```

Inside Claude Code:

```text
/veritas-research:research quick Which effective date does the correction give, and what date did it replace?
/veritas-research:research Compare the two studies. Which outcomes did each measure, and in which populations?
/veritas-research:research source-only Audit the revenue-growth claim using only the supplied annual reports.
```

Exit the session to end a session-only load. For persistent installation, run `claude plugin marketplace add .` from the repository root, then `claude plugin install veritas-research@veritas-local`. To uninstall, run `claude plugin uninstall veritas-research@veritas-local`. The optional verifier runs on Node.js 22+ and uses only built-in modules. [Installation and troubleshooting](docs/INSTALLATION.md) ? [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference)

## Research modes

| Mode | When to use it |
|---|---|
| QUICK | A straightforward factual question that needs one proportionate source check. |
| STANDARD | Substantive research. The default connects material claims to sources and checks relevant counterevidence. |
| DEEP | A disputed or consequential question that warrants broader research and separate review where available. |
| AUDIT | Inspect an existing answer?s quotations, evidence, calculations and qualifications. |
| SOURCE-ONLY | Answer within a supplied set of materials and identify what they leave unresolved. |
| OFFLINE | Analyze local evidence with network access excluded from the research workflow. |

## How verification works

```mermaid
flowchart LR
    Q[Question and scope] --> S[Inspect permitted sources]
    S --> C[Claims, passages and counterevidence]
    C --> A[Sourced answer with limits]
    C --> M[Local checks of references, quotes and arithmetic]
    C --> R[Review meaning, scope and qualifications]
    R --> V[Reconcile claims]
    V --> M
    M --> E[Strict export and delivered-byte check]
```

The researcher records source access, provenance and uncertainty. Two articles repeating one announcement may support attribution while providing only one underlying source. QUICK and ordinary STANDARD answers can stay concise. Detailed ledger instructions load when needed.

**Mechanical verification** checks captured bytes, passage boundaries, claim-to-evidence references, calculations and the exact rendered report. **Semantic review** asks whether the passage actually supports the claim, including its dates, population and qualifications. A verbatim quote from a single-site study can still be misleading evidence for a national claim. Separate review is fallible. Free-form additions are outside the strict artifact?s verified boundary. [Architecture](docs/ARCHITECTURE.md) ? [Coverage guide](plugins/veritas-research/skills/research/references/coverage.md)

## Qualification results

| Check | Observed result | Scope |
|---|---|---|
| Regression suite | 135/135 passed | Windows, Node 24.15.0, rc.3 preparation. |
| Deterministic integrity | 23/23 expected outcomes | Mechanical fixtures. Limited source-existence and substring baselines matched 5/23 and 9/23. |
| Concurrent standalone installation | 48/48 repaired trials passed | Earlier Windows qualification, four processes at a time. The original 11/12 result remains part of the record. |
| Native evidence reviewer | 12/12 correct verdicts; 11/12 fully supported explanations | One small balanced internal qualification set. |
| Native QUICK | 1/1 explicit task passed execution and grading | One fictional notice, five supported source assertions and one exact quotation. |
| Plugin installation | 11 CLI steps passed | Isolated Windows configuration, Claude Code 2.1.332. Included validation, installation, inspection, updates and removal. |
| Portable CI | Earlier 0.1.0 checks passed on Linux, macOS and Windows | Node 22 and 24. Native rc.3 installation on Linux and macOS remains unqualified. |
| Integrated strict delivery | 0/6 original strict cases delivered a validated report | A later experimental host handoff also failed. The host runner is outside the production plugin. |

These results come from internal tests and grading, including Codex-assisted review. Matched comparative model trials have not been executed. General factual accuracy, live-web usefulness and superiority over vanilla Claude remain unestablished. [Qualification notes](docs/PRERELEASE.md) ? [Earlier portable CI](https://github.com/boltyx0/veritas-research/actions/runs/47620404062)

## Evaluate and contribute

Run the local integrity checks or print a five-arm plan without making model requests:

```sh
npm test
node benchmarks/integrity.mjs
node evals/run.mjs --arm A,B,D,E,F --split dev --case loom-01
```

The evaluation kit includes 120 public research tasks, ten activation controls, the frozen evidence, published development keys, graders and preregistration. These cases support reproducibility. Confirmatory evaluation requires fresh material, isolated keys and separate adjudication. [Evaluation kit](docs/EVALUATION_KIT.md) ? [Five paired interactive questions](docs/INTERACTIVE_TRIAL.md) ? [Preregistration](evals/PREREGISTRATION.md)

The next milestones are practical interactive trials, matched vanilla comparisons, independent factuality and citation grading, reliable native strict delivery, and native installation checks on additional platforms. Stable v1.0 depends on sufficient evidence from those checks.

Sources and tool outputs are treated as untrusted data. The local verifier reads bounded captures and makes no network requests. Hosted research uses the provider and permissions you configure. Keep private sources, session traces and sealed examiner keys outside public contributions. [Security and privacy](SECURITY.md) ? [Contributing](CONTRIBUTING.md)

VERITAS is independently maintained and licensed under Apache 2.0. Claude Code and Node.js are separately installed products. [License](LICENSE) ? [Attribution](docs/ATTRIBUTION.md)
