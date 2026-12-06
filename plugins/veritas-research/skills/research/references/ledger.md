# Local evidence ledger

Publication and modification dates accept year, year-month or calendar date in ISO order. For DOI URLs, the declared DOI must agree with the URL identifier. An optional passage `source_version` must match the source record. Confirming upstream registration or publication history requires separate evidence.

Start from examples/ledger.json and schemas/ledger-1.0.json in this skill. One UTF-8 JSON file holds a session, sources, passages, claims, calculations, review events, contradictions, budgets and optional historical validation receipts. Required keys with unknown metadata use null. Keep capture text under a trusted directory, each snapshot in a flat, operator-selected .txt file. Use an immutable private copy during checking. Other source references are opaque descriptions or HTTP(S) URLs. The validator never opens a path or URL found in source content. LF and CRLF differ. Preserve bytes when copying fixtures.

Run from the installed skill directory:

```sh
node scripts/veritas.mjs doctor
node scripts/veritas.mjs init offline "Which dates are established by the archive?"
node scripts/veritas.mjs hash examples/survey.txt
node scripts/veritas.mjs check examples/ledger.json examples
node scripts/veritas.mjs packet examples/ledger.json
node scripts/veritas.mjs export examples/ledger.json examples
node scripts/veritas.mjs canonical examples/ledger.json
```

The init command emits a new ephemeral session. To obtain offsets without counting characters, place just the exact excerpt in a separate UTF-8 file and run `node scripts/veritas.mjs locate CAPTURE.txt EXCERPT.txt`. A missing or ambiguous match fails. Apply `packet` to the populated ledger with an empty reviews list to obtain the review digest. Record that value in reviews returned against this packet. The operator chooses all input paths.

The example is fictional. Replace the entire session and re-review all claims before production use. Only persist a session with authorization. For ephemeral research use a private temporary directory or work in context. OS backups, provider logs and shell history have independent retention policies. Captures should contain only the authorized representation. Redacted text and extracted text need their own hashes and extraction descriptions. Mark unseen originals explicitly.

**Source records.** Store issuing entity, title, dates, version, jurisdiction, conflicts and provenance where known. Record redirects observed by the host. Record the actual final reference. Use a shared lineage identifier for syndicated reports. Duplicate digest, URL or lineage is a signal to inspect independence. Verify source authorship, official domain, identifiers against issuer and retraction information in a separate review where possible. DOI validation here checks syntax only. Metadata and reported retrieval times are attestations. Hashing a captured file cannot authenticate an upstream response.

**Passages.** Quote offsets use Unicode code points, zero-based, exclusive end. Line numbers start at one. Optional locators accept `page:N` for form-feed-delimited text or `section:Title` for the nearest preceding ATX heading in the capture. These refer to the text representation. Document original printed pagination separately in provenance. A snippet, abstract or inspected summary without snapshot uses null offsets, line, locator, capture and hash, plus an access limitation. Unavailable sources can appear in the bibliography without evidence. Captured abstracts should identify extraction scope and access limitations.

**Claims and reviews.** List evidence IDs for and against each material assertion. Distinguish partial support, conflict, missing evidence and inherently unverifiable judgments. Store conflicting evidence and its disposition even after narrowing a conclusion. Use NOT_YET_VERIFIED until reviewed. Match the review to the final claim and citations. Scope notes and assumptions belong with the claim. Material factual clauses omitted from the ledger are outside the export contract.

**Calculations.** Use decimal strings and explicit units. Each operand must appear as a number in a cited passage. Allowed formulas are sum, arithmetic mean, difference (first minus second), product, ratio, percent (100 × first / second), percent_change (100 × (second − first) / first), percentage_points (second minus first, inputs in %), convert/fx (amount × quoted rate), and days_between (second UTC calendar date minus first). Product units join with *, rates are output-unit/input-unit. FX requires a cited ISO rate date. Round half away from zero at 0–12 places. Verify the selected inputs, methodology, exchange-rate direction, sample and denominator separately.

**Result.** check returns PASS, DEGRADED or FAIL with a hash of the canonical input, actual quote count, errors, limitations and duplicate groups. Only PASS permits export. The exporter prints a plain-text report, using IDs as labels and generating its own bibliography. A failed command exits 2. Shell redirection may create an empty file before the CLI starts. Write a new destination and promote it only after success. Never use prior validation history as evidence of the current run. Use a separate file or retain stdout to save the current receipt.

**Scope and budget.** A nonempty `allowed_sources` list restricts every mode. An empty list in SOURCE-ONLY authorizes zero sources. In the other modes an empty list leaves source membership unrestricted by this field. Enter whole counts for tool calls, model calls and tokens. Fractional USD estimates and milliseconds are accepted. The operator supplies the limits and readings. The CLI does not meter a model session or authenticate who reviewed it.

**Numerical evidence.** Write an established calculated result as a fixed-point value followed by its declared unit, such as `25%`, `5 percentage points`, `0.50 ratio` or `3 days`. Three-letter currency codes can also precede the amount. The verifier accepts `percent` and `per cent` for `%`, and `percentage point` or `percentage points` for `pp`. FX requires a positive rate and a standalone date token in the rate passage. Other operations use a null rate date. A calculation takes at most 64 operands. Quote source units, denominators and rate direction with enough surrounding text for a reviewer to assess their meaning. Values displayed with non-supported formatting require an explicitly qualified calculation or a source giving unambiguous fixed-point operands.

**Source differences.** Shared DOI, HTTP resource excluding its fragment, capture hash or declared lineage is reported for inspection. A source whose announced modification clearly predates its publication is flagged for document-history review. Partial dates are compared only at their shared precision. An exact captured span cannot serve as opposing evidence for the same claim under a second ID.
