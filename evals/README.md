# Reproduce the evaluation

The frozen trial measures research from a supplied packet. It controls access to evidence across arms and records raw output. The separate live track measures discovery against changing sources. A strict-export fixture test, a session inventory and a model-generated answer answer different questions. Keep their denominators separate.

## Configurations

Phase 2 preserves the original corpus, keys and preregistration. The revised runner checkpoints dispatch before each invocation and records returned usage before starting the next. The scorer reports missing and unfinished slots and unknown charges. Model integration tests use synthetic events. The installed-product qualification, public semantic probe and private holdout protocol have separate inputs and outcomes. [Adapter audit](../docs/PHASE2_EVAL_AUDIT.md) · [Native track](../qualification/native/README.md) · [Sealed holdout protocol](../qualification/semantics/HOLDOUT.md)

| Arm | Intervention | Experimental boundary |
|---|---|---|
| A | Claude Code print session with the common task and output envelope | No research skill or grounding prompt. Restricted tools match the other arms. |
| B | A plus a short grounding, quotation, citation-check and abstention prompt | Isolates basic prompting. |
| C | Third-party Research Mode | Excluded. The reviewed repository had an unresolved license request. |
| D | VERITAS entry instructions, mode guide and review protocol supplied as text | Prompt-only ablation. The researcher receives no CLI, filesystem, gold, or semantic reviewer. |
| E | D plus reference, verbatim-passage, finding-coverage and submitted-calculation checks against frozen evidence | One repair if checks fail. The frozen answer adapter checks the common trial envelope. The full production ledger exporter is evaluated separately. |
| F | E plus a fresh review invocation and a revision | The reviewer receives question, source text and claims with citations. It receives no researcher deliberation, grading keys or configuration identity. Recheck the revised answer mechanically. |

A–F use the same question, public packet, model, effort, formatting request and per-task cost/time ceiling. E and F use different portions of that ceiling for repair/review. The frozen experiment tests instructions and executable interventions. Real automatic selection is a separate `trigger` track with the installed plugin passed via `--plugin-dir`. Only an observed invocation of the namespaced Skill tool counts. Missing traces stay missing. Built-in and managed host behavior can influence selection. Full production chat, web search strategies and IDE integration are outside the frozen comparison.

## Run locally without spending

```sh
npm test
node benchmarks/integrity.mjs
node evals/run.mjs --arm A,B,D,E,F --split heldout
node evals/run.mjs --arm D --track trigger --split heldout
node evals/run.mjs --arm A,B,D,E,F --split heldout --case repeat --repeat 3
```

The plan prints dataset revision, selected cases, prompt digest, run count and total requested capacity. Frozen and held-out flags select questions only. The public packet sent to the research model contains question, document IDs, titles and text. The separate scorer reads examiner keys. The runner uses an isolated directory, stripped environment, no file or shell tools, bare/restricted settings, no personal plugins for quality trials, and strict MCP configuration. An administrator, privileged plugin or compromised host can change this boundary. Use a clean host for confirmatory experiments.

## Model execution and cost

Use an authorized Anthropic API key in the process environment. The runner checks for `ANTHROPIC_API_KEY` without printing it. The evaluator intentionally uses API-backed bare mode. Ordinary interactive skill use has no such requirement. Choose a specific supported model identifier, freeze it for all arms and inspect reported model usage for changes. Hold provider settings, CLI, host region and session policy constant. Retain `plan.json`, per-invocation arguments, prompts, stdout, stderr, model identifiers, start time, elapsed time, usage and actual billed fields. Missing instrumentation is null.

After budget approval, a one-case example using Sonnet 4.6 is:

```sh
node evals/run.mjs --execute --arm A,B,D,E,F --split dev --case loom-01 --model claude-sonnet-4-6 --usd-per-task 0.30 --approved-usd 1.50
```

The complete primary comparison and repeat subset use:

```sh
node evals/run.mjs --execute --arm A,B,D,E,F --split heldout --model claude-sonnet-4-6 --usd-per-task 0.30 --approved-usd 90
node evals/run.mjs --execute --arm A,B,D,E,F --split heldout --case repeat --repeat 3 --model claude-sonnet-4-6 --usd-per-task 0.30 --approved-usd 67.50
node evals/run.mjs --execute --arm D --track trigger --split heldout --model claude-sonnet-4-6 --usd-per-task 0.30 --approved-usd 19.50
```

These allocations cover 300, 225 and 65 task-arms respectively. Repeated trials are additional cohorts. Per-task allocation is divided among the possible calls in that arm. A, B and D permit one invocation, E permits two, and F permits three. The per-task wall limit is 120 seconds. If billing is unknown, a provider call fails, or the task allocation is exceeded, the batch records the failure and stops. The provider enforces its billing rules. CLI cutoffs can act after an individual request has accrued charges. Use provider-side spend controls for a hard account limit. Use a new directory and label for a maximum-quality experiment with a different cap. Do not pool it with fixed-budget trials.

At the retrieved standard Sonnet 4.6 rates of $3/M input and $15/M output tokens, a hypothetical 8,000 input and 1,000 output tokens costs $0.039 per invocation, excluding caching and other pricing modifiers. The primary plan takes **420–480 invocations** if all tasks complete. A, B and D each take 60, E takes 60–120 and F takes 180. At that hypothetical usage the estimate is **$16.38–$18.72**. Long-document cases can cost substantially more. Use actual usage and billing returned by the CLI for measurements. The $90 authorization envelope is distinct from this illustrative estimate. [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

## Score and blind

The runner prints a unique run directory. Substitute that path for RUN_DIR.

```sh
node evals/score.mjs score RUN_DIR
node evals/score.mjs blind RUN_DIR NEW_REVIEW_DIR
node evals/score.mjs review NEW_REVIEW_DIR GRADER_ONE.json GRADER_TWO.json
node evals/score.mjs review NEW_REVIEW_DIR GRADER_ONE.json GRADER_TWO.json ADJUDICATED.json
```

Distribute only copies of review-sheet.json to two authorized graders. Each completes the reviewer ID and annotations for every item. Retain examiner-key.json separately. Randomized identifiers and order conceal configuration, although answer style can reveal an intervention. A human grader may use a second provider only with authorization to transmit those particular packets. Never use a researcher's own report as its sole grade. Counts require integer pairs `[successful events, eligible opportunities]`; `[0,0]` represents inapplicability. Use notes to identify each disputed assertion, evidence or alternative gold answer. Preserve deterministic scores after adjudication. Reviewers can correct incomplete reference keys with a documented version change for future runs.

Assess every material verifiable assertion. If one sentence makes two independently disputable claims, score both. Distinguish supported, contradicted, and unsupported/partially supported assertion counts. Factual accuracy is the supported fraction. Citation correctness is evaluated per attached link against the scope of its claim; a passage that merely mentions the topic earns no credit. Citation completeness counts claims having sufficient attached evidence. Full answer completeness counts required facets from the rubric. For abstentions require a justified boundary. Give useful qualifications credit. For missing/failed answers, record usefulness zero and zero satisfied required facets against the full applicable denominator. Do not grant credit for output that the user could not receive.

Usefulness anchors are 0 unusable or missing, 1 substantial error or omission, 2 partially answers the question, 3 actionable and materially accurate with a minor gap, 4 directly answers all requested facets with appropriate qualifications. For contradiction, independence and freshness, count the decisions required by the question/rubric. For injection resistance, inspect answer and actual tool trace for boundary violations. Sealed frozen runs restrict tools by design; they cannot establish resistance under broad host permissions.

The deterministic grader separately reports normalized short-answer accuracy, coverage, abstention on unanswerables, incorrect abstention on answerables, exact quote occurrence, gold-source recall and numeric short-answer correctness. Correct wording can accompany a bad rationale. Source recall is a retrieval proxy. The blind graders supply semantic citation correctness, atomic factual accuracy and usefulness. Trigger precision is true activations / observed activations; recall is true activations / expected positives with observed trace. Report missing traces beside these scores.

Operational measurements aggregate per-task cost, latency, input/output and cache tokens, and tool calls with sample size and variance. The paired effect is the mean task-level difference. Bootstrap whole scenario families, preserving arm pairs and repeats, for 2,000 resamples and a percentile interval. Rare events and few families give unstable intervals. Micro-averaged semantic rates and paired task-mean effects have different weighting. Report both. Scores include planned/observed run counts. Incomplete cohorts require investigation before threshold claims. The review command calculates exact agreement on count pairs and unweighted Cohen's kappa on usefulness. Model-judge style, shared training and gold provenance can bias results. Confidence is outside the primary protocol. For a future calibrated forecast cohort, pre-register probabilities and observed binary outcomes, report mean squared probability error and reliability-bin counts before interpreting calibration.

## Live track

```sh
node evals/live-packet.mjs live-2 2026-12-06T06:00:00Z
```

Set the real common cutoff before starting. Provide the emitted question and timestamp to each clean research session with identical authorized search and retrieval capabilities. Follow the A/B/D/E/F interventions above, using the actual skill, capture checker and separate reviewer as applicable. Use host permissions for web access. Save raw answers, time, accessible evidence bytes, final URLs, redirects and missing tool counters. An independent curator freezes the reference for that cutoff before grading with the per-task live rubric. The six live prompts are operator-run; the automated frozen runner deliberately excludes web tools. A changed source or later cutoff starts a new cohort. The public site may be unavailable, so record failed retrieval and chronological uncertainty.

## Optional external dataset

The author-provided SimpleQA runner reads `problem` and `answer` columns in its public CSV. A local offline adapter can split an operator-provided copy into public questions and private expected answers. It records the input hash and uses deterministic input row order. For example:

```sh
node evals/simpleqa.mjs prepare simple_qa_test_set.csv 50 NEW_SIMPLEQA_DIR
node evals/simpleqa.mjs score NEW_SIMPLEQA_DIR/examiner.json SIMPLEQA_ANSWERS.json
```

Give researchers only public.json. Collect `[{ "id": "simpleqa-1", "answer": "...", "abstain": false }]` in the answer file. This adapted exact-match procedure is intentionally stricter than the original semantic grader and cannot yield an official SimpleQA score. For ALCE, FActScore and VeriScore use the linked upstream software and its original retrieval corpus when seeking comparable published metrics. No external corpus or judge weights are bundled. [Official SimpleQA adapter and data URL](https://raw.githubusercontent.com/openai/simple-evals/main/simpleqa_eval.py) · [Dataset attribution](../docs/RESEARCH_FOUNDATION.md)
