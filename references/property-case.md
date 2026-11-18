# PropertyCase v1

Machine contracts live in `schemas/`. Fixtures are synthetic engineering examples, not market evidence.
Money is nominal JPY, rates are decimals (0.01 = 1% per year), time is integer months.
Every required scalar can be null in a draft; absent sections and fields are also draft missing data.
Empty strings, negative costs, infinite values, down payment above price, and fractional months are invalid.

Sections:
- `property`: purchasePriceYen; optional exclusiveAreaSqm, stationName, walkMinutes, address, builtYear, structure.
- `financing`: downPaymentYen, annualInterestRate, termMonths. Fixed-rate amortizing loan only.
- `ownershipCosts`: managementFeeMonthlyYen, repairReserveMonthlyYen, annualPropertyTaxYen, annualInsuranceYen, otherMonthlyYen.
- `rent`: comparableRentMonthlyYen, initialCostsYen, annualGrowthRate.
- `transaction`: purchaseCostsYen, saleCostRate, saleFixedCostsYen.
- `assumptions`: annualPropertyGrowthRate, annualInvestmentReturnRate, annualOwnershipCostGrowthRate, initialLiquidAssetsYen.
- Building-depreciation mode adds `assumptions.depreciationLandShareRate` (0–1) and `depreciationRemainingMonths` (integer 1–1200), both required with evidence when either is present. Set annualPropertyGrowthRate to 0 to disable market-price changes. Land is held constant; only the current building allocation depreciates. Completion uses this mode by default.
- `decision`: holdingPeriodMonths.
- `sources`: id, kind, locator, accessedAt.
- `evidence`: field (JSON pointer), value, category, sourceId when sourced, note, optional method, conflict (boolean).
- `resolutions` (optional): field, value, reason. Required when retained evidence has differing values for a computational field, even when every conflict flag is false. A resolution must match the case value and a retained evidence value; unresolved flags still block freezing.

All computational fields require evidence records. FACT and ESTIMATE require an existing source; ESTIMATE also requires method. USER INPUT and ASSUMPTION require a note identifying the user's choice or an explicitly labeled system planning scenario. Values must match the field. Disagreements require explicit conflict resolution; retained contrary evidence must have `conflict: false` after resolution.

Allowed source kinds are exactly `url`, `pdf`, `image`, `text`, `user`; use `text` for pasted listing text. Do not invent `user_text` or `web`. Retrieval date belongs in `accessedAt`; the listing's own update date and any stale-data issue belong in evidence notes. Use image/PDF page or region locators for values read visually, without silently sourcing them from a later web search.

For example, after the user confirms the latest management fee, retain both source observations:
```json
{"field":"/ownershipCosts/managementFeeMonthlyYen","value":19200,"reason":"User confirmed source B is the current applicable fee; source A is retained as the earlier observation."}
```
Place this object in `resolutions`. It does not assert consent by itself; the host must actually obtain/record that confirmation. Convert listing units such as 万円 or percentages deterministically when preparing JSON; do not confuse this extraction normalization with independently recalculating financial results.

Frozen envelope: schemaVersion, engineVersion, inputHash, case. No timestamp is added, so identical inputs reproduce identical frozen bytes. The hash covers canonical case JSON. The engine checks hash and versions on every run.
