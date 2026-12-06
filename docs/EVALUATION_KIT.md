# VERITAS experimental evaluation kit

From the extracted kit root with Node.js 22 or later:

```powershell
node --test evals/data/integrity.test.mjs
node benchmarks/integrity.mjs
node evals/run.mjs --arm A,B,D,E,F --split dev --case loom-01
```

The first command checks the public fixture data. The second compares the full mechanical verifier against two deliberately limited citation checks. The third prints a trial plan. All three run locally without inference. See [preregistration](../evals/PREREGISTRATION.md), [dataset provenance](../evals/data/README.md) and the [practical paired trial](INTERACTIVE_TRIAL.md). From the extracted kit, use the local marketplace commands in the [plugin guide](../plugins/veritas-research/README.md).

The five configurations are vanilla, basic grounding, VERITAS instructions, added mechanical checks, and added separate semantic review. The frozen experiment uses a common answer format and source packet. It does not exercise the entire interactive product. The original public research and activation cases are available for regression. Their published keys preclude treating them as a fresh sealed holdout. Keep grading keys outside the researcher workspace. Actual matched comparative results are pending.

Given a completed compatible run directory, use `node evals/score.mjs score DIR` for objective scores and `node evals/score.mjs blind DIR NEW_DIR` to prepare blind materials. Keep the examiner key with the coordinator. Give each reviewer only the blinded materials. Measure agreement before adjudication. This kit contains no execution receipts, private examiner records or account configuration.

Recreate the companion ZIP from the candidate checkout with the system bsdtar (called tar on Windows), writing to an unused destination:

```powershell
tar --format zip -cf veritas-evaluation-kit.zip .claude-plugin/marketplace.json LICENSE plugins/veritas-research benchmarks/integrity.mjs evals/data evals/PREREGISTRATION.md evals/run.mjs evals/protocol.mjs evals/metrics.mjs evals/score.mjs docs/INTERACTIVE_TRIAL.md docs/EVALUATION_KIT.md
```

The file list reproduces the kit contents. The companion ZIP may vary in timestamps. To build and verify the versioned plugin ZIP from the full checkout use `node tools/package.mjs` and `node tools/package.mjs --verify`.
