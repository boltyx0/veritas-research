# Independent verifier audit

The audit began at commit `1cf1700`. A separate implementation reviewer inspected the verifier, parser, arithmetic, CLI, schema, synthetic survey, reviewer brief and guides. All probes used fictional local records. No retrieval, paid inference or external review was used. Severity below describes the effect on the local verification contract.

## Baseline defects and repairs

Line numbers in this table refer to the baseline revision. Unless otherwise specified, start with `examples/ledger.json`, make the indicated change and refresh fixture review digests with `reviewDigest`. Refreshing digests in these synthetic tests isolates a mechanical check. A production edit requires a fresh semantic review.

| Severity | Baseline location | Reproduction and observed behavior | Current behavior |
|---|---|---|---|
| High | `scripts/verify.mjs` lines 94–105 and 221–226 | In STANDARD, retain the S1 allowlist, add S2 and point E1 at S2. Verification passed. In SOURCE-ONLY, the packet command emitted S2 even when verification would fail. | The verifier and pre-review packet enforce an explicitly populated allowlist in every mode. The packet also resolves links before output. |
| High | `scripts/verify.mjs` lines 78–82 and 221–226 | The digest covered qualifications, but the reviewer packet omitted session assumptions, session limitations, claim type, claim limitations and dispute records. The example reviewer could miss the postal exclusion. | The packet carries these qualifications and identifies dispute passages. The proposed verdict, previous reviews and proposed dispute resolutions stay private. |
| Medium | `scripts/verify.mjs` lines 192–194 | Verify the original, edit the claim and call the report function with the old receipt. The function printed the altered claim under the original PASS hash. The CLI normally obtained a fresh receipt. | Report generation requires the authentic, unmodified in-process PASS receipt and checks the current ledger digest. |
| Medium | `scripts/verify.mjs` lines 71–75 and 174–183 | Changing `25%` to `25 percentage points` still passed. A space-grouped `1 000` matched the operand `1`; a Unicode fraction slash allowed fragments. The FX date lookup accepted an identifier containing a date as a substring. | Established calculated claims require the associated result unit. Numeric token checks reject these ambiguous fragments. The FX date must be a standalone token in the cited rate passage. |
| Medium | `scripts/arithmetic.mjs` lines 27–35 and 49–52 | A negative exchange rate produced an ordinary result. Non-FX operations silently accepted a rate date. An out-of-contract rounding precision could reach BigInt arithmetic through the direct function. | The arithmetic entry point checks precision before arithmetic, requires positive FX rates and reserves rate dates for FX. The schema and runtime share the 64-operand limit. |
| Medium | `scripts/verify.mjs` lines 144–149 | Move the sole review to one year before the capture it reviews. The ledger passed. | A review bound to the current revision must follow or coincide with every cited capture's declared retrieval timestamp. An operator can still misstate both timestamps. |
| Medium | `scripts/verify.mjs` lines 113–115 and 157–166 | Publication in May 2026 and modification in May 2025 passed silently. Cloning one captured span under a second passage ID also let it provide both sides of a purported conflict. | Clearly inverted publication chronology produces DEGRADED. The comparison respects shared date precision. Identical captured spans under different IDs cannot substantiate opposing sides of one claim. The existing conflict test now cites a distinct passage establishing the exception. |
| Medium | `schemas/ledger-1.0.json` lines 75–166 | A quarter tool call, half a model call and three-quarters of a token passed. The export contained no budget limits or observed totals. | Whole counts are required for model calls, tool calls and tokens. Fractional cost and elapsed time remain valid. The report prints the submitted values and describes their origin. |
| Medium | `scripts/verify.mjs` lines 37–49 and 99–131 | The scanner built an offset array per code point plus arrays for all lines, pages and headings, and retained every indexed capture until the ledger finished. | Captures are processed one at a time. Only cited span positions are indexed. Reused input passages are tokenized once per check. The local measurements below quantify one ordinary workload. |
| Low | `scripts/verify.mjs` lines 104–115 and 190–218 | Distinct fragments of one web resource or matching DOI declarations went unflagged if the other duplicate signals differed. Export omitted exact quote positions, FX date, source conflicts and the reviewer identity basis. Unicode line and paragraph separators could split a rendered field. | Duplicate groups include normalized DOI and fragment-free resource URLs. Report output includes detected shared attributes, locators, rate date where applicable, source metadata and review provenance. Unicode separators are escaped. |
| Low | `scripts/io.mjs` lines 81–84 | A question with 16,384 supplementary Unicode characters met the schema limit but was rejected because the JS implementation counted two UTF-16 units per character. | The validator counts code points when the fast UTF-16 length check exceeds the schema limit. |

The example's ledger version and review digest remain valid. The scope repair gives a populated allowlist the same meaning across modes. Existing established calculated claims that lack an explicit result unit need updated wording and a new review. A serialized receipt can still be kept as a record; programmatic report generation obtains a fresh in-process receipt.

## Measurements and reproduction

Run `node --test tests/phase2-verifier.test.mjs tests/verifier.test.mjs tests/security.test.mjs` from the repository root. The added regression cases cover negative and positive examples, including the representative dense-line capture, qualified partial dates, distinct dispute evidence, unknown source links, currency code placement and the reviewed example. Run `node benchmarks/integrity.mjs` for the frozen 23-case deterministic comparison. Its known semantic-generalization control still receives mechanical PASS.

The separate local resource measurement ran on Windows with Node 24.15.0. Each of five paired repetitions used fresh processes. Execution order alternated. Each process read the same ledger and eight distinct 262,144-byte captures and checked eight exact passages. Each capture contained the original heading and quotation, followed by repeated 72-character survey record lines. Each ledger referenced all eight snapshots and bound its single review to that revision. Verification returned PASS and checked eight quotes in every process. Process peak RSS includes Node startup. Elapsed time covered only the verification call.

| Measurement | Baseline samples | Repaired samples | Baseline median | Repaired median |
|---|---|---|---:|---:|
| Peak RSS, KiB | 111720, 111960, 112240, 112832, 112068 | 65752, 65924, 65876, 65552, 65492 | 112068 | 65752 |
| Verification time, ms | 59, 56, 57, 55, 55 | 47, 40, 50, 44, 43 | 56 | 44 |

To reproduce the workload, make eight copies of the example source and passage records with IDs S1–S8 and E1–E8. Give each source its own capture name, local reference and hash; point each passage at its corresponding source. Set the allowlist to S1–S8. Create each capture from the following expression, using the example passage text and one-based index `i`. Record `process.resourceUsage().maxRSS` and the difference between `performance.now()` readings around `verify` in clean Node processes for the two revisions.

```js
const prefix = "# Quarterly notice\n";
const filler = "A panel clerk counted returned paper forms during the reporting period.\n";
const text = (prefix + passage.text + "\n" + filler.repeat(3700)).slice(0, 262142) + i + "\n";
```

## Remaining limits

Allowlist entries and capture metadata come from the caller. They can establish consistency within a submitted ledger, while an independent authorization manifest or trusted capture service would be needed to authenticate permission and origin. An archived URL may be a legitimate offline source. The verifier reads local captures and cannot attest to the tools a researcher used earlier.

The reviewer still decides whether operands refer to the correct entity, period and denominator, whether units genuinely describe them, whether other material numbers were omitted, and whether a causal or jurisdictional conclusion follows. A matching quote, an in-range reported budget or a self-described independent review can coexist with a false statement. The strict report covers ledger entries; prose written separately needs its own coverage check.

A current review requires an operator-attested method and identity. Neither identity nor independence is cryptographically established. The digest identifies a revision. A single workstation performance sample and synthetic regression cases do not measure answer quality or establish deployment-wide resource ceilings.
