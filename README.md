# VERITAS

VERITAS is a research plugin for Claude Code. It tracks the sources behind individual claims, checks citations and quotations locally, and includes a separate reviewer to assess whether the evidence supports a conclusion.

VERITAS is experimental. Its verification utilities have been tested, but comparative trials have yet to establish whether it improves research accuracy.

## Install

Add the GitHub marketplace and install the plugin for your user account. This makes VERITAS available across your local projects.

```bash
claude plugin marketplace add boltyx0/veritas-research
claude plugin install veritas-research@veritas-local --scope user
```

Check that `veritas-research@veritas-local` appears in the plugin list, then start Claude Code.

```bash
claude plugin list
claude
```

Inside Claude Code, invoke the skill with this command. You can also put your question on the same line.

```text
/veritas-research:research
```

You need Claude Code and permission to use the tools your question requires, such as web search or local file reads. The optional verifier requires Node.js 22 or newer. It uses built-in modules and needs no npm install step. For a session-only ZIP, a local checkout or a standalone skill, see the [installation guide](docs/INSTALLATION.md).

## Usage

Choose a mode before the question, or omit it for STANDARD. For questions about local documents, supply the files or their paths.

```text
/veritas-research:research quick When did the first Landsat satellite launch? Cite the mission record.
/veritas-research:research deep What evidence links a four-day workweek to employee health? Which findings, if any, come from randomized trials?
/veritas-research:research Can ordinary Python threads run in parallel in CPython 3.13? Check the versioned documentation and explain which builds support it.
/veritas-research:research audit Check the claim in report.md that revenue grew 20% against the cited annual accounts. Show the figures and calculation.
/veritas-research:research source-only Using only the two supplied leases, compare their renewal deadlines and quote the relevant clauses.
```

| Mode | When to use it |
|---|---|
| QUICK | Check a straightforward fact against a relevant source. |
| STANDARD | Answer a substantive question with evidence for each main claim. |
| DEEP | Investigate a disputed or complex question, look for contrary evidence and request separate review where available. |
| AUDIT | Check the claims, citations and calculations in an existing answer or report. |
| SOURCE-ONLY | Work within the sources you specify and identify what they leave unanswered. |
| OFFLINE | Use supplied text or approved local files without fetching new evidence. |

SOURCE-ONLY and OFFLINE guide how Claude gathers evidence. Tool permissions determine which restrictions the host enforces. Selecting OFFLINE does not disconnect a hosted model.

## Verification

```mermaid
flowchart TD
    A[Inspect sources] --> B[Link claims to supporting or contrary passages]
    B --> C[Review conclusions and qualify the answer]
    B -. Optional separate reviewer .-> C
    C --> D[Sourced answer]
    C -. When strict output is requested .-> E[Run local mechanical checks]
    E -->|Pass| F[Render report and check delivered bytes]
```

Mechanical checks compare quotations with captured text, resolve evidence references, recompute supported calculations and check the integrity of a rendered report. Semantic review asks whether the passage supports the conclusion. For example, a quotation about one hospital can be accurate even when the answer applies it to an entire country. The [verification architecture](docs/ARCHITECTURE.md) explains what the local tools check.

## Testing

| Check | Observed result |
|---|---|
| Automated regression tests | 135 passed on Windows during rc.3 preparation. |
| Deterministic integrity fixtures | All 23 matched their expected outcomes. |
| Native evidence reviewer | On 12 internal cases, all 12 verdicts were correct and 11 explanations stayed fully within the evidence. |
| Native QUICK | One explicitly invoked task completed, and its answer passed source and citation checks. |
| Plugin installation | The rc.3 installation, update and removal checks passed on Windows. |

Earlier portable CI passed on Linux, macOS and Windows for version 0.1.0. Native rc.3 installation on Linux and macOS remains untested. The [qualification notes](docs/PRERELEASE.md) cover installer concurrency trials, test environments and historical strict-delivery failures. The [evaluation guide](evals/README.md) describes the comparison arms and grading methods.

## Known limitations

- Answers can contain invented facts or citations. Mechanical checks cannot establish that every conclusion is true, and semantic reviewers can make their own errors.
- Integrated native strict report delivery remains experimental and unqualified. Matched comparative research-quality trials have yet to run.
- Automatic activation can miss a research question. Invoke the skill explicitly when you want to use it.

## Update or uninstall

Refresh the marketplace before updating the plugin.

```bash
claude plugin marketplace update veritas-local
claude plugin update veritas-research@veritas-local
```

To uninstall the plugin, run this in your terminal.

```bash
claude plugin uninstall veritas-research@veritas-local
```

## Security and contributions

The local verifier reads captured files without making network requests. Research in Claude Code uses the provider and tool permissions you configure. Keep private source material out of public issues and test fixtures. See the [security policy](SECURITY.md) and [contribution guide](CONTRIBUTING.md).

VERITAS is licensed under the [Apache License 2.0](LICENSE).
