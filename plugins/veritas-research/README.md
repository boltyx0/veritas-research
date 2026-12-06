# VERITAS research

Experimental candidate for Claude Code, version 0.2.0-rc.3. Ask a factual question, compare conflicting sources or audit a document. VERITAS asks Claude to inspect the material, cite the passages that bear on the conclusion, and tell you what the evidence leaves open.

## Try it in a session

From the directory containing the downloaded archive, check its SHA-256 against the release checksum and start Claude Code:

```powershell
Get-FileHash -Algorithm SHA256 .\veritas-research-0.2.0-rc.3.zip
claude --plugin-dir .\veritas-research-0.2.0-rc.3.zip
```

In the session:

```text
/veritas-research:research quick What date does the attached announcement give for the change?
/veritas-research:research source-only Which outcomes did these two studies actually measure?
/veritas-research:research audit Check the numbers and quotations in this memo against its sources.
```

STANDARD is the default for substantive questions. DEEP adds contradiction search and a separate review when available. OFFLINE limits research to local evidence. For ordinary questions, ask for the answer and its sources. Request a strict answer file explicitly when you need a reproducible artifact. Exit and restart Claude without the flag to remove a session-only load. ZIP loading is documented in the [Claude Code CLI reference](https://code.claude.com/docs/en/cli-reference).

For persistent use from the source checkout or extracted companion evaluation kit, run the following from its root. Start a fresh Claude session after installation.

```powershell
claude plugin marketplace add .
claude plugin install veritas-research@veritas-local
```

To uninstall, run `claude plugin uninstall veritas-research@veritas-local`. Remove that local catalog with `claude plugin marketplace remove veritas-local` if you no longer use it.

## Evidence and limits

A cited company statement can establish what the company claims. An independent performance comparison needs evidence of how the products were tested. An exact quotation may support a narrower conclusion than the writer draws. The skill and its read-only evidence reviewer ask Claude to distinguish these cases. Ordinary answers still depend on accessible sources and model judgment. An unreadable original, related sources repeating the same report, or a small sample can change the answer.

The optional Node.js 22+ verifier uses built-in modules. After extracting the plugin, run this worked example from its root:

```powershell
node skills/research/scripts/veritas.mjs check skills/research/examples/ledger.json skills/research/examples
node skills/research/scripts/veritas.mjs answer skills/research/examples/ledger.json skills/research/examples
```

The checker can bind local source bytes, exact quotations, references, arithmetic and a rendered answer. Claims omitted from a free-form answer audit, deceptive source material and mistaken judgments can escape those checks. For strict delivery, validate the actual delivered bytes. Independent end-to-end native qualification of the integrated strict workflow remains incomplete.

The Windows checkout passed 135 automated tests and matched all 23 expected deterministic integrity outcomes during release preparation. An earlier native QUICK answer passed its source check. A separate native reviewer returned the expected verdicts on 12/12 test claims, with one overstatement in a rationale. General research accuracy, live-web usefulness and comparative gains remain unmeasured. The companion evaluation kit provides the frozen corpus, protocol and a no-inference dry run.

The plugin has no automatic uploads, telemetry, hooks or extra provider integration. Claude processes research inputs under your configured host permissions and provider. Choose authorized tools and retain private captures only where appropriate. The local verifier needs no network access. See the [ledger guide](skills/research/references/ledger.md), [coverage guide](skills/research/references/coverage.md) and [Apache 2.0 license](LICENSE).
