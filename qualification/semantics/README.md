# Semantic reviewer qualification

These original fictional records test whether a reviewer can recognize context-dependent support, challenge a misleading claim and preserve a sound inference. Every cited passage occurs verbatim in its source. A literal quotation checker would accept every quote. The release contains **36 development claims across 18 families**, with a supported and adverse example per family. The two classes and family names are examiner material.

The [single-file public packet](blind-development.json) contains neutral IDs, full source context, claim text and return instructions. Give only that file to the reviewer in a clean context. Previous exposure to this checkout, keys, grading protocol, this README or discussions of item construction compromises blinding and must be logged. The packet and key are publicly recoverable here. Report any resulting score as development evidence.

## Running a review

1. Before exposing the packet, freeze its digest, reviewer identity/method, model revision and budget, applicable decision thresholds, allowed tools, and plan for omissions. Keep author, operational reviewer and examiner identities distinct. Capture actual identity and environment evidence where available; self-identification alone is an attestation.
2. For the included public revision, give the reviewer only `blind-development.json`. For a new randomized development session run the export command below into separate new destinations, protect the examiner location and hand over the public file alone. Changing opaque IDs or order does not remove prior exposure to underlying cases.
3. In a fresh context request one JSON object with the packet ID and judgments, each with opaque case ID, decision and a brief source-grounded rationale. Save the original bytes and timestamp before scoring; record tool access, model revision, elapsed time and failures where observable. A missing answer needs no invented row. `unreviewable` records an explicit inability to assess. An assessable claim with insufficient evidentiary support should be flagged.
4. Run the scorer with the matching key. A duplicate or foreign ID, mismatched packet or invalid decision rejects the input. Retain invalid raw returns and report the failure. If no response was observed, record the trial as unreturned and all cases missing. Do not pass a synthetically constructed answer off as a reviewer return.

```sh
node qualification/semantics/review.mjs export PUBLIC.json EXAMINER.json
node qualification/semantics/review.mjs score qualification/semantics/development-key.json REVIEW.json
```

The score includes per-family and overall misses (accepted adverse / assessed adverse), false rejections (flagged valid / assessed valid), assessed/planned for each class, missing and explicit unreviewable IDs, the two correct-decision counts over every planned opportunity, and observed errors with examiner explanations. Empty denominators are null. Scoring evaluates decision direction only. For rationale adequacy have two examiners independently compare the given reason with the case evidence and necessary qualification, labelling adequate, wrong reason, or unreviewable. Freeze both initial reviews, resolve disagreements, and publish correct-decision-and-adequate-reason over planned as a separate outcome. No decision result proves that a proposed correction is sound. One pair per family supplies very little precision about that family.

| Family | Distinction |
|---|---|
| Misleading excerpt, negation | Rejected drafts, motions, inconclusive tests and explicit nonfindings |
| Population, causation | Respondents versus residents; associations versus causal explanations |
| Source version, effective date, jurisdiction | Applicable edition, operative date and territorial or institutional scope |
| Calculation inputs, units | Matching period and denominator, weights, scale and percentage points |
| Uncertainty, inference | Wide intervals, unresolved possibilities and logically supported deductions |
| Source independence, conflicting evidence | Duplicate reporting, independent acquisition and unresolved conflicts |
| Attribution, authority, entity identity | Who said or decided what, and about which entity |
| Material omission, missing evidence | Eligibility conditions, absent data and appropriately bounded unknowns |

Run `node --test tests/phase2-semantics.test.mjs` for fixture and scoring checks. Test-generated mock decisions exercise the scorer only. The source and public development key are unsuitable for a novel confirmatory test. [Sealed holdout protocol](HOLDOUT.md) · [Expanded live tasks and grading](LIVE.md)
