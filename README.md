# Japan Buy vs Rent

Give your AI agent a Japanese residential listing: URL, screenshot, PDF, or text.
It extracts an auditable property case and uses a deterministic engine for cash flow, modeled net worth, break-even, and sensitivity.

Listing → evidence-backed PropertyCase → frozen snapshot → deterministic engine → explanation.

## Local use

Requires Node.js 20+. No npm install is required for the bundled runtime.

```sh
node scripts/bvr.mjs version
node scripts/bvr.mjs validate fixtures/legacy-colab.json
node scripts/bvr.mjs freeze fixtures/legacy-colab.json --out case.frozen.json
node scripts/bvr.mjs analyze case.frozen.json --horizon 360 --checkpoints 60,120,240 --out result.json
node scripts/bvr.mjs scenario case.frozen.json --preset core-sensitivity-v1 --out scenarios.json
```

Outputs refuse overwriting existing files; choose new names for repeated runs.
Fixtures contain synthetic values, not Japanese market defaults. The legacy regression covers only the mortgage payment for a ¥64 million loan, 1% nominal annual rate, and 420 months.

## Skill installation

The repository root is the skill. Link it as `~/.codex/skills/japan-buy-vs-rent` rather than maintaining a second copy. On Windows, a directory junction can reference this checkout. Keep the checkout available while using the skill. Restart or refresh the host's skill discovery as needed. Explicit invocation: `$japan-buy-vs-rent`.

Other Agent Skills hosts can load the same root SKILL.md and references; agents/openai.yaml is optional Codex metadata. Runtime compatibility is in metadata/body because the local quick validator does not accept the draft specification's top-level compatibility key.

## Development

```sh
node scripts/build.mjs
node --test tests/core.test.mjs
```

`src/core/engine.ts` uses a JavaScript-compatible TypeScript subset, currently with type checking disabled. `build.mjs` emits the identical source to `dist/core/engine.mjs`; it is not a compiler or dependency bundler. There are no runtime third-party dependencies. Full static TypeScript checking is a remaining engineering improvement.

Schemas use only the JSON Schema keywords implemented in the small runtime validator. Do not add new keywords without updating its interpreter and tests. `scripts/create-contracts.mjs` regenerates schemas and synthetic fixtures; it does not gather real property evidence.

## Model boundaries

Fixed-rate owner-occupied residential comparison only; see references/financial-model.md for exact timing and exclusions. No variable-rate mortgage reset, tax-credit calculation, capital-gains tax, investment-tax calculation, affordability assessment, forecast, investment property, or web app is included. Inputs and modeling assumptions require provenance. No Japan-specific transaction defaults are silently inserted.

Mortgage principal/interest semantics were cross-checked against [CFPB's amortization explanation](https://www.consumerfinance.gov/ask-cfpb/how-does-paying-down-a-mortgage-work-en-1943/) and the [Japan Housing Finance Agency repayment-method material](https://www.jhf.go.jp/files/a/public/jhf/300201738.pdf), accessed 2026-10-05. Neither is evidence for synthetic fixture costs or individual eligibility.

## Acceptance status

This is a local **0.1.0-dev candidate**, not a public v1 release.
Code tests and skill format validation are recorded in VALIDATION.md. Behavioral eval cases are in evals/cases.json; creating them is not executing them. Full host URL/PDF/image workflows, independent agent behavior, and prompt-injection eval execution remain unaccepted. No remote upload or public release has been performed.
No public distribution license has been selected; public licensing is deferred.
