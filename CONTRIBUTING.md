# Contributing

Use Node.js 22+ and a reviewed checkout. Run `npm test`, `node tools/check.mjs` and `node benchmarks/integrity.mjs` before proposing changes. Run both manifest validators with the target version of Claude Code when changing distribution metadata. Add a focused regression case for any false pass or false rejection. Check error paths and successful reports through the actual CLI.

Changing the ledger's serialization or verification semantics requires a schema/version decision and a compatibility note. Keep third-party material out of the frozen corpus unless its license, attribution, provenance and distribution scope have been reviewed. Record dataset revisions before running new comparisons. A held-out result used to tune the skill becomes development evidence. Report the original result and use a fresh independently curated holdout for confirmatory claims.

Use semantic versioning for the plugin and record user-visible changes in CHANGELOG.md. Before public distribution, obtain the owner's approval for the project name, license, publication destination, release notes, costs and any externally visible action. Local test execution does not constitute release approval.
