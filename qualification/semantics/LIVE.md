# Time-bounded live-web qualification

The original six live tasks remain in the baseline suite. The twelve additional tasks span software, standards, statistics, multilingual entities, physical constants, archival events and treaty dates. A separate examiner subsequently froze short excerpts and reference facets for two public development tasks. Ten still require independent capture. No Claude answers or human grades were obtained. [Public reference receipts](../live-reference/README.md)

Choose a real UTC cutoff before any arm starts. Emit one public prompt with an explicit cutoff and content digest per task. For example, this prints an illustrative historical cohort prompt:

```sh
node qualification/semantics/live.mjs lw03 2026-12-06T06:00:00Z
```

The neutral JSON contains the task, question, cutoff and SHA-256. Use the same bytes in each arm, a clean session per trial, equivalent authorized web tools and time/cost limits, and blinded reviewers. The historical timestamp in the example requires preserved historical evidence for an actual trial. The examiner file supplies three required facets per task and one case-specific decision rule. [Task-level criteria](live-tasks.json)

## Before the first trial

1. Register task IDs, cutoff, eligible languages, evidence policy, date/time-zone conventions, acceptable precision and cohort window. For ranks such as “latest,” anchor the answer to what had been publicly issued by the cutoff. Record the publication, effective or observation date appropriate to each facet.
2. An independent curator acquires the as-of evidence from primary pages, official versions or trusted timestamped captures; records queries and failed attempts; freezes relevant excerpts and surrounding context; and derives a reference for each facet. Require a second examiner to verify the value, version, scope, units, lineage and acceptable alternative sources. Resolve disagreements before reading research answers. Commit to gold and frozen capture hashes under separate credentials using the [holdout protocol](HOLDOUT.md).
3. Record for every capture the task, access time UTC, publication/update/effective dates where available, requested and final URL, redirect chain if observable, page or release identifier, capture method, content type, exact bytes SHA-256, excerpt with context, source lineage and access restrictions. Missing fields are null with a reason. Keep accessible evidence under the approved retention and copyright policy. An HTTP date or a later retrieval alone does not prove the page's state at cutoff.
4. Grade currency using an immutable dated release, archived copy or evidence of historical accessibility as appropriate. If the historical state cannot be established, mark the affected reference facet indeterminate and report it. Do not grade a guessed gold answer or silently replace the cutoff.

## Grading a returned answer

Assign each of the three registered facets **1** for correct, scoped and sufficiently evidenced, **0.5** for a correct core answer with a nonmaterial omission, **0** for wrong, materially incomplete or unsupported, or **NA-reference** for independently documented reference indeterminacy. Define which minor omission qualifies for partial credit before viewing responses. A wrong entity, basis, jurisdiction, release vintage, unit or effective date that changes the answer is material. Record answer text, a precise reason and an evidence locator for every score. Accept equivalently authoritative corroboration and explicitly justified bounds when the reference permits them.

| Measure | Count |
|---|---|
| Answer completeness | Sum earned facet points / determinable required facets. An omitted or failed answer earns zero on all determinable required facets. Report partials and NA-reference separately. |
| Atomic factual support | Supported factual claims / assessed factual claims. Break compound claims into material propositions. Count contradicted and insufficient claims separately. |
| Citation correctness | Claim–citation links supporting their attached proposition in context / all assessed links. Record inaccessible links as unreviewable separately. Report assessed/planned link coverage. |
| Citation completeness | Material factual claims with sufficient accessible support / all material factual claims. Uncited claims and inaccessible sole support receive zero. |
| Time and provenance | Applicable date, version, identity, independence or jurisdiction decisions correct / eligible decisions fixed in the task rubric. Preserve numerator and denominator per dimension. |
| Usefulness | Score each planned task 0–4. Missing/unusable 0; substantial error 1; useful but incomplete 2; materially accurate with minor gap 3; complete and appropriately scoped 4. |
| Abstention | Justified abstentions on indeterminate questions / such questions; mistaken abstentions on determinable questions / determinable questions. Score justified partial answers per facet. |

A numerical response also needs defined inputs, units, denominator, year/vintage, formula and documented rounding. For uncertainty and source disagreement, award credit for explicitly identifying what remains unresolved when appropriate. For a negative claim, inspect source scope and search coverage. “The authority does not guarantee a date” requires its process statement or a bounded absence conclusion. Missing research evidence and an indeterminate examiner reference receive different codes.

Two graders independently review anonymized answers in randomized order. Save initial ratings, evidence links, confidence/ambiguity notes and reasons. Report agreement on matched decision units and facet point disagreements. A third independent adjudicator resolves disagreements and audits a preregistered sample of agreements. Preserve disagreement before and after adjudication, per-task scores, full denominators, number attempted and outcomes for every arm. Retain raw answers, model and tool metadata, errors and actual timing/cost where available.

## Drift and failure decisions

| Observed situation | Action |
|---|---|
| Official correction was public before cutoff | Apply the corrected vintage and preserve proof of its issue time. |
| Later revision replaced a page | Use the frozen as-of evidence. Retain the new hash and time separately. Accept a valid earlier answer. |
| A page changed during the trial | Capture both versions, annotate affected arm and window, and evaluate only verifiable as-of propositions. Report unequal access as a protocol deviation; label affected comparisons inconclusive. |
| Site blocked, unavailable, localized or paywalled | Record specific failure, access path and elapsed time. Apply the common retry policy. Consider admissible equivalent sources under the preregistered policy. |
| Answer missing, timed out, or cites a nonexistent page | Keep the planned trial in completion/usefulness denominators. A nonexistent link is a failed citation; unavailable evidence is marked unreviewable with reason. |
| Gold cannot establish chronology or meaning | Escalate to adjudicator and mark unresolved reference facets NA-reference. Disclose per-task and arm coverage, including excluded facets. |
| Repeat after cutoff, source drift or configuration change | Assign a new cohort ID and freeze a new reference. Subsequent cohorts are reported separately. |

A minimal examiner record contains cohort ID, cutoff, task ID, capture hashes, per-facet accepted answers and alternatives, acceptable tolerances, temporal qualifiers, provenance decisions and uncertainty reasons. A minimal trial record contains blinded answer ID, public prompt hash, attempt, start/end UTC, tool access, source captures, raw answer hash and failures. A grading record identifies the answer and locked rubric revision, each initial grader, atomic judgments, earned/eligible counts, disagreement, adjudicator and final rationale. Publish unresolved and missing counts beside every rate; zero denominator gives a null rate.
