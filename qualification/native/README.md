# Native development qualification

For the bounded Windows product smoke with **runner-owned strict delivery**, use `node qualification/native/run-observed.mjs run-host standard-product --included-only` after confirming remaining included Max capacity and disabled paid credits. The model hands off a reviewed ledger with file tools. The runner returns the validated report path in a separate receipt. This opt-in route has a different delivery contract from the historical native trials below. [Public qualification results and boundaries](../../docs/PRERELEASE.md)

This track submits ordinary research requests to the native Claude Code client. Run from the root of the working tree. A real local marketplace install determines the plugin location. The model session uses the installed folder via the supported session-local plugin flag. No research instructions are injected in place of a plugin. A disposable Claude configuration isolates installation state. Only the model subprocess uses the operator's normal login.

```sh
node qualification/native/run.mjs plan
node qualification/native/run.mjs install
node qualification/native/run.mjs diagnose
```

The diagnose command checks CLI availability and flags, first-party login metadata and an unauthenticated TLS handshake to api.anthropic.com. It stores no credentials and sends no inference request. A failed handshake in this environment prevented a model pilot. It does not establish whether a particular model is enabled on the account. Enterprise proxy arrangements can differ from the direct TLS test. An operator on such a host can use ordinary interactive Claude Code with authorized proxy settings and retain a separate cohort.

**Run one native smoke first.** Check `/status` and the plan's remaining included usage, with paid usage credits disabled, in the authorized Claude account. `--included-only` acknowledges this operator check. It cannot enforce a provider billing setting. If the account would incur a charge, stop. The runner rejects alternate keys/provider configurations. It uses the subscription's configured model and records the model identity returned in the trace. CLI cost fields are reported separately from account charges. A confirmed model response to the small explicit task is the gate for broader qualification. Ordinary terminal cross-check: launch `claude --plugin-dir ./plugins/veritas-research`, then enter `/veritas-research:research quick Using only this fictional notice, what is its corrected date? Original date 12 March. Correction 19 March.` A manual answer without a machine-readable trace cannot fill the automated stage metrics.

```sh
node qualification/native/run.mjs run quick-date --included-only
```

After a successful native smoke, run one task at a time. The remaining IDs are `standard-product`, `deep-science`, `audit-finance`, `source-law`, `offline-tech` and `standard-news`. They cover six modes and seven topic areas. All sources in this track are original fictional files. Current-affairs clipping analysis in this track uses supplied material. Live retrieval has a separate cohort.

Natural-language activation controls are `code`, `debug`, `translate`, `rewrite`, `chat`, `fact-check`, `compare`, and `literature`. Example:

```sh
node qualification/native/run.mjs run debug --included-only
```

Control prompts contain neither slash commands nor plugin instructions. An attempted but denied Skill call is distinct from successful activation. A missing model turn or incomplete trace gives no negative observation. With completed controls, compute precision as correctly activated positives divided by all successful activations, and recall as correctly activated positives divided by observable positives. Report planned, completed and unknown counts alongside each rate. These eight convenience cases are a usability probe. The separate 65-control held-out trigger plan has different sampling and access.

### Trace and grading contract

- A UUID directory under `.runs/native` preserves plan, provider diagnostics, raw JSONL streamed during execution, stderr, bounded artifacts and outcomes. A terminated process can leave an incomplete directory. Retain it as interrupted. Every restart gets a new ID. The plan records public task text, exact CLI options, skill and reviewer revisions, version, source hashes and approved commands.
- Stages require observations. Inventory requires a native initialization record. Explicit activation requires a paired, successful Skill call. Source reading requires a paired Read result with the supplied text. Captures must match original input bytes and a successful Write. The checker reads the final ledger from disk, resolves sources and claims, and independently revalidates it.
- The trace adapter requires a successful, exact verifier command after the last ledger write, with its receipt matching that ledger. Final delivery requires rendering, a bound answer write, a matching coverage command and a final reply containing the artifact name or exact validated text. An instruction or an agent's narrative about these steps earns no stage credit.
- DEEP and AUDIT retain draft and final ledgers. A distinct review requires the named native Agent, its matching successful tool result, and the actual packet from the verifier. The checker inspects per-claim reviewer decisions and observable revisions/removals, plus a fresh reviewer event when a different packet was approved. Whether a revision resolves the substance requires blind semantic grading. The evidence reviewer has read-only tools.
- QUICK needs a source read and a completed answer; no ledger or second agent is required. Compare actual latency, input/output/cache tokens, failed tool calls and permission friction from complete traces. Installation inventory estimates always-on tokens. Provider usage records actual consumption where exposed. This tool does not measure user satisfaction.
- `--restricted`, a fresh task directory, tool limits, exact verifier commands, no MCP and denied unattended permission prompts bound the test. Local OS permissions and managed settings still apply. This development host is unsuitable for keeping confirmatory keys secret from a privileged process. Follow the separate custody protocol for that experiment.

A blocked trial produces a diagnostic receipt. Its unobserved stages have no quality or activation scores. A new or changed native event format may yield an incomplete assessment. Inspect raw evidence before changing the adapter or revising a historical verdict. Model-generated prose in tool output or source files is untrusted data. Review the raw traces privately before sharing them.

[Subscription support for native print mode](https://support.claude.com/en/articles/15036540-use-the-claude-agent-sdk-with-your-claude-plan) · [Authentication](https://code.claude.com/docs/en/authentication) · [CLI reference](https://code.claude.com/docs/en/cli-reference) · [Paid usage credits](https://support.claude.com/en/articles/12429409-manage-usage-credits-for-paid-claude-plans)
