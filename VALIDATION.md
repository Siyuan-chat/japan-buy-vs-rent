# Local candidate validation — 2026-10-05

Candidate: 0.1.0-dev. Runtime engine: 0.1.0; schema: 1.

Executed on this candidate:
- `node scripts/build.mjs`: successful; runtime emitted from the same JavaScript-compatible TypeScript source.
- `node --test tests/core.test.mjs`: 12 tests passed, 0 failed.
- Bundled skill-creator `quick_validate.py` on repository root: `Skill is valid!`.
- Local installation: `C:/Users/Siyuan_ye/.codex/skills/japan-buy-vs-rent` is a directory junction to this checkout; SKILL.md is readable through that link. Actual refreshed host discovery has not been observed.

Code coverage exercised: legacy mortgage regression, zero-rate and cash branches, incomplete drafts, invalid costs/terms/liquidity, provenance/conflict guards, canonical reproducibility, tamper/version protection, buy/rent direction, no crossing, principal conservation, liquidation/net-worth identities, hand-computable equal case, result schema, shared-core scenarios, and CLI validate → freeze → analyze → scenario with overwrite protection and exit codes.

These are implementation tests and local static checks, not independent acceptance of the financial model or agent behavior.

Pending v1 gates:
- Execute trigger, workflow and adversarial cases in `evals/cases.json`; currently NOT_RUN.
- Validate real host URL/image/PDF extraction and user-resolution workflows.
- Independently review the initial financial semantics, especially tax exclusions and shared monthly budget, before claiming decision-model acceptance.
- Replace disabled TypeScript checking with typed source and a real compilation/check pipeline if retaining the proposed TypeScript development requirement.
- Select a distribution license and validate public release packaging before any release. No public release or remote synchronization is authorized here.

The supplied specification is preserved unchanged in `docs/original-spec-v1.txt`. The model's newly specified timing and exclusions are in `references/financial-model.md`. No market prices, Japanese tax rates, or investment return defaults were invented.
