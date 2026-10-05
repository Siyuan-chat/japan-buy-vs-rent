# Core engine candidate validation — 2026-10-05

Final candidate: local web form + pure typed core + structured input contract + Node compatibility adapter; engine 0.1.0/schema 1.

- `npm test`: strict TypeScript build and 27 tests passed, 0 failed.
- Strict static checking ran within the final candidate build (`noEmitOnError: true`).
- Six pre-refactor fixture snapshots cover months 0/1/12/60/120/240/420/421/480.
  All numeric checkpoint fields remain within 0.01 JPY; leader and break-even match.
- Pure export dependency graph checked for Node imports, filesystem/network/time/random calls.
- CLI validate/freeze/analyze/scenario integration and original result schema still pass.
- New math checks cover zero/tiny/high rates, final settlement, contribution symmetry,
  investment timing, transaction rules, negative equity, repeated crossings, input validation,
  deterministic/non-mutating execution and optional output flags.
- Web contract checks cover unknown/null/string inputs, serializable field-level errors,
  invalid options, dependent liquidity checks, unchanged safe/throwing results, and immutability.

Actual browser UI main-flow checks passed: missing fields, synthetic example, result changes,
stale-result clearing, option errors/recovery, form reset, refresh clearing, JSON preview,
desktop/mobile layout and console errors. See docs/web-tool.md for observations and screenshots.
Physical JSON download is NOT_VERIFIED: the in-app browser did not emit a download event.
Independent financial review and Agent behavioral evals remain NOT_RUN. No public release.
The Node evidence adapter is JavaScript; all financial core modules use strict TypeScript.
Financial timing/exclusions remain in references/financial-model.md; API and contract
reconciliation are in docs/core-engine.md. The supplied original spec is unchanged.

Skill format validation and local junction installation were observed on the earlier candidate;
they were not rerun for this engine-only change. Host extraction/eval gates remain pending.
