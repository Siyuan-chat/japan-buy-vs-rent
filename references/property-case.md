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
- `decision`: holdingPeriodMonths.
- `sources`: id, kind, locator, accessedAt.
- `evidence`: field (JSON pointer), value, category, sourceId when sourced, note, optional method, conflict (boolean).

All computational fields require evidence records. FACT and ESTIMATE require an existing source; ESTIMATE also requires method. USER INPUT and ASSUMPTION require a note identifying the user's choice. Values must match the field. Disagreements require explicit conflict resolution recorded in the note; retained contrary evidence must have `conflict: false` after resolution.

Frozen envelope: schemaVersion, engineVersion, inputHash, case. No timestamp is added, so identical inputs reproduce identical frozen bytes. The hash covers canonical case JSON. The engine checks hash and versions on every run.
