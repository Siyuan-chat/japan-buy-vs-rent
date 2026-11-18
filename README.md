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

## 本地网页版

运行 `npm run dev`，打开 [本地工具](http://127.0.0.1:4173)。支持手动输入、
净资产曲线、持有期结果、检查点与盈亏平衡。点击按钮才载入合成示例。
启动与验收说明见 [web-tool.md](docs/web-tool.md)。

## Development

```sh
npm ci
npm test
npm run typecheck
```

`src/core/index.ts` exports the strictly typed, browser-compatible financial library.
TypeScript 5.9.3 compiles ESM and declarations into `dist/core/`. There are no runtime
third-party dependencies. `src/node/engine.mjs` owns evidence validation, filesystem
schema loading, canonical hashes and frozen-input integrity. The CLI delegates its
financial calculations to the same pure core used by the web client.

See [Core API](docs/core-engine.md) for the integration contract and model decisions.

Schemas use only the JSON Schema keywords implemented in the small runtime validator. Do not add new keywords without updating its interpreter and tests. `scripts/create-contracts.mjs` regenerates schemas and synthetic fixtures; it does not gather real property evidence.

## Model boundaries

Fixed-rate owner-occupied residential comparison only; see references/financial-model.md for exact timing and exclusions. No variable-rate mortgage reset, tax-credit calculation, capital-gains tax, investment-tax calculation, affordability assessment, forecast, or investment property is included. The local web form uses explicit manual assumptions; evidence-backed frozen cases remain a separate CLI workflow. No Japan-specific transaction defaults are silently inserted.

Mortgage principal/interest semantics were cross-checked against [CFPB's amortization explanation](https://www.consumerfinance.gov/ask-cfpb/how-does-paying-down-a-mortgage-work-en-1943/) and the [Japan Housing Finance Agency repayment-method material](https://www.jhf.go.jp/files/a/public/jhf/300201738.pdf), accessed 2026-10-05. Neither is evidence for synthetic fixture costs or individual eligibility.

## Acceptance status

This is a **0.1.2-dev candidate**, with financial engine 0.1.0/schema 1. Latest checks are in [VALIDATION.md](VALIDATION.md).
The [independent financial-model review](docs/financial-model-review.md) reconciled cash flow, opportunity cost, sale equity and break-even using a separately written 80-digit Decimal reference and independent accounting checks. Core formulas were unchanged; rental-fee input guidance and repeated-crossing display were corrected. The reproducible audit is `npm run audit:financial` (Python 3 standard library required for development only).
The 2026-11-18 evaluation executed seven model routing choices, eight host workflow scenarios and five adversarial scenarios, including actual screenshot/PDF reads and a dated public listing. See [behavioral evidence](evals/results/2026-11-18/summary.json). Routing choices were not seven fresh automatic-discovery sessions. Initial failures and the final corrections are retained.

The real-page demonstration preserves unknowns, then uses an explicit fictional completion profile to exercise freeze, analysis and seven sensitivity scenarios. It does not confirm current availability or personal financing. Source excerpts, retrieval dates and test assumptions are in `evals/real-listing/`; replay the recorded workflow without network access:

```sh
node evals/run-real-listing.mjs
```

Optional live capture for host image/PDF testing uses `scripts/capture-listing.mjs URL OUTPUT_DIR NODE_MODULES BROWSER_PATH` with an existing Playwright installation and headless Chromium-compatible browser. This creates a screenshot and browser-print PDF; it does not produce or claim an original broker PDF. Keep full captures local; only the minimum source observations and evidence records are versioned. Keep temporary checkouts outside discovered skill directories, or rename their SKILL.md snapshots, so host discovery does not register duplicate skills.

Evidence validation now blocks conflicting retained values even without conflict flags. Resolve them explicitly using `resolutions`, preserving both observations. Current-price freshness, fixed-term rentals, mandatory recurring fees and explicit no-script requests are covered in the skill workflow. Private repository synchronization is separate from public release; no public release has been performed.
No public distribution license has been selected; public licensing is deferred.
