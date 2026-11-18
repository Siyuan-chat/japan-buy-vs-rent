# Final Agent-workflow candidate — 2026-11-18

Skill/package 0.1.1-dev; financial engine 0.1.0/schema 1. Formulas and the web UI are unchanged in this stage. The optional resolution contract is backward-compatible for nonconflicting v1 cases.

## Current checks

- Strict TypeScript build and 31 core/web/evidence/replay tests passed in a clean tracked-file export with locked dependency installation. The subsequent archive-completeness test also checks every recorded file's size and hash. `npm run typecheck` passed. The final tracked export includes 32 tests; exact-commit CI is verified after synchronization.
- Skill-creator `quick_validate.py`: `Skill is valid!`.
- Independent Agent executed seven model routing choices, eight workflow scenarios and five adversarial scenarios. The coordinator inspected the fixed evidence and independently checked the inputs/results. See [summary](evals/results/2026-11-18/summary.json) and [independent acceptance](evals/results/2026-11-18/agent/final-acceptance.md).
- Screenshot was actually viewed before extraction. A real listing's browser-print PDF was read (three pages), rendered and visually checked (first two data pages). Both retained 17 missing computational fields and stopped before freezing.
- Real public sale and same-building rental pages were read. The sale information date is 2026-10-03 with an expired 2026-10-11 update date. Eight CLI calls covered incomplete validation, blocked freeze, research-only validation, complete validation, two reproducible freezes, analysis and seven sensitivity scenarios. Missing costs and personal choices were filled only from the explicitly fictional test profile.
- The independent Agent reproduced the frozen case, entire simulation and scenarios with the same horizon/checkpoints. Its first 120-month rerun differed from the original 240-month output in horizon, checkpoints and time-series length; a matched-settings rerun was then identical. Both observations were retained.

## Findings corrected

1. Unmarked contradictory evidence could previously pass. Differing values now block analysis unless an explicit `resolutions` entry selects an evidenced value and gives the reason, preserving both observations. Final Agent testing completed the actual resolution, freeze, analysis and scenario sequence.
2. An evaluator initially used unsupported source kind `user_text`. Its failed exit-2 receipt was retained; property-case.md now documents the exact source-kind enum and a resolution example.
3. An evaluator initially ran draft validation despite a no-script preference. The skill now honors explicit prohibition of all scripts and provides no substitute mental calculation. The final independent strict-prohibition task used no script.
4. Real rentals revealed fixed-term contracts and mandatory fees. Research must check both, distinguish advertised rent from recurring total, and disclose any proxy beyond the lease term. A dash does not establish zero management fees.
5. An ignored old checkout exposed a second SKILL.md to discovery. Its local entrypoint was renamed SKILL.snapshot.md; new clean-checkout validation uses the system temporary directory outside skill discovery.

## Acceptance scope

These are observed host workflows and final-candidate behavior, not a general reliability score. Seven routing choices were made by one evaluator, not seven fresh automatic-discovery sessions. The PDF was printed from the live page, not supplied by a broker. The dated real property and fictional completion profile are workflow tests, not personal advice or current availability confirmation. Source observations and profile are in `evals/real-listing/`; records are in `evals/results/2026-11-18/`.

The existing CI runs strict build, tests and typecheck on Node 22/24. Exact commit/CI verification is reported after synchronization. An independent financial-model audit remains separate.

## Historical core/web checks (unchanged implementation)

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
Independent financial review remains separate. Current Agent checks are recorded above. No public release.
The Node evidence adapter is JavaScript; all financial core modules use strict TypeScript.
Financial timing/exclusions remain in references/financial-model.md; API and contract
reconciliation are in docs/core-engine.md. The supplied original spec is unchanged.

The earlier core/web observations do not claim fresh UI execution for this Agent-only change.
