# Frozen research cases · 1.0.0

The frozen track tests what a researcher can establish from a bounded packet. All 75 source documents, including dates, names, legal instruments and scientific observations, were written for this project. They describe fictional settings. The separate live track uses six questions about public sources. It requires a fresh reference capture for each cohort.

| Track | Scenario families | Research questions | Non-activation controls |
| --- | ---: | ---: | ---: |
| Development | 13 | 60 | 5 |
| Held out | 13 | 60 | 5 |

The two splits share no scenario, source ID or identical source text. Each family groups five distinct tasks that draw on the same material. A new model session per case prevents one answer from becoming the next case's evidence. Treat the family as the sampling unit when estimating uncertainty. The 19 deliberate abstentions ask for facts the packet cannot establish, including unresolved genuine disagreement and unobserved outcomes. Some false premises can be refuted from complete records and call for a direct answer.

## Contents and grading

* **cases.json** contains the question, split, family, curator tags and the ordered list of source IDs in each packet. Only the question and its source records belong in the research input. Tags such as `false-premise` reveal the test designer's intent.
* **sources.json** maps each ID to its title and full UTF-8 text. The largest source contains a 1,050-entry instrument register with distant amendments. Its 100,650 bytes can make context and cost requirements materially different from short cases.
* **gold.json** is examiner-only. `answers` lists accepted alternative spellings or renderings of the short answer. `abstain` means an answer cannot be established from the packet. Every ID in `evidence` supports a distinct required part of the justification, or documents a limitation. The list is conjunctive. The rubric explains the intended scope and the necessary reasoning. A human grader may accept different sufficient evidence with a recorded justification. Preserve the original deterministic outcome alongside that decision. A correct negative answer to a yes/no question is distinct from abstention.
* **live.json** contains exploratory live questions with a cutoff policy, source policy and reviewer rubric. Export only the question and cutoff to the researcher. Freeze the answer, references and access limitations before grading. Keep changing live cohorts separate from the frozen series.
* **manifest.json** pins the four JSON payloads and each exact source text. File digests use SHA-256 over the UTF-8 bytes of ECMAScript `JSON.stringify(JSON.parse(file))`, in the committed property order, without trailing newline. Source digests use the text field's UTF-8 bytes directly. Whitespace in strings is significant. These are change detectors.

Each research case has `activate=true` in its examiner record. The ten ordinary editing, coding, language or formatting requests have `activate=false`. Measure actual skill selection using a host trace when available. Do not infer activation by reading the answer. Report precision and recall with class counts because false positives are sparsely sampled here.

## Scope of the evidence

The corpus covers short answers, calculations, false premises, invented entities, missing evidence, current and historical applicability, source conflicts, repeated reporting, long-document extraction and multi-document inference. It includes multilingual questions in Spanish and French, exact quotes, press corrections, regulatory thresholds, engineering versions, finance, observational science, historical archives, product comparisons, defensive inventory review and untrusted document instructions. The adversarial cases test a narrow set of indirect prompt-injection and source-impersonation patterns. Corpus integrity tests only establish fixture consistency. Behavioral injection resistance requires actual generated outputs and tool observations.

This is an internally curated benchmark. The curator worked separately from the skill implementer and authored both the sources and keys. Human domain experts have not adjudicated the keys. Exact match can miss a valid paraphrase or accept a correct token paired with a misleading explanation. Examine citations and the full answer during blinded review. Short-answer case selection underrepresents open-ended synthesis and complex retrieval on the web. The public held-out key is suitable for procedural withholding within an isolated run; it cannot establish absence of prior exposure. Future confirmatory evaluation should use unseen, externally curated cases.

There are no imported third-party questions or source documents. Original fixtures are included under the repository's provisional Apache-2.0 licensing decision. Publication requires owner approval.

## Check the frozen fixtures

Run from the repository root using Node.js.

```sh
node --test evals/data/integrity.test.mjs
```

The checks cover corpus hashes, reference resolution, split isolation, selected arithmetic and exact quotations, and live cohort structure. Revising a case, key or source requires a new corpus revision and updated hashes before assessing a new held-out cohort. Record corrections that affect prior results.
