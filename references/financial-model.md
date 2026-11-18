# Financial model 0.2.0

This is an explicit initial model specification; the pasted product brief did not define these formulas. No empirical tax or market parameters are asserted.
The 2026-11-18 implementation review independently reconciled cash flows, opportunity cost, sale equity and crossings without changing these formulas. See [review and accounting identities](../docs/financial-model-review.md) for scope, reproducible Decimal checks and observed fixes.

Version 0.2.0 adds an explicit **building-depreciation valuation** used by default in the minimal-input planning workflow. Let purchase price be P, allocated land share L, remaining building life R months, and elapsed month m. Value is `P*L + P*(1-L)*max(0,1-m/R)`: land stays constant, only the CURRENT building allocation declines linearly, and the building cannot go below zero. Do not depreciate the used building a second time from its historic original construction cost. This is a comparison convention, not a house-price forecast or guaranteed resale price. Tax depreciation deductions remain excluded for owner-occupation.

Draft fields `assumptions.depreciationLandShareRate` and `depreciationRemainingMonths` must appear together with evidence. Their mode requires `annualPropertyGrowthRate: 0`, which disables market-price changes rather than making the whole property constant. The allocation and remaining-life ranges express input uncertainty. Legacy inputs with neither depreciation field retain the original explicit growth-rate behavior for API compatibility; the skill and `bvr_prepare` do not forecast or automatically stress market price. Existing 0.1.0 frozen snapshots must be revalidated and re-frozen for 0.2.0; never edit their versions or hashes in place.

Month 0: both alternatives start with identical liquid assets. Buy pays down payment and purchase costs; rent pays nonrefundable rental initial costs. Assets must cover both. Property begins at purchase price; loan begins at price minus down payment. Both are liquidated hypothetically at each checkpoint, including month 0.

Mortgage: fixed nominal annual rate / 12, monthly annuity, zero-rate branch principal / term. Cash purchase has zero mortgage. Each month interest accrues on opening principal; principal repayment reduces balance. Final payment settles residual. No adjustable-rate schedule or refinancing.

Price and investment: annual effective change converted via `(1+r)^(1/12)`. Current-month rent and ownership costs use opening-month escalated amounts. Fees, insurance, and property tax are spread monthly; all ownership costs escalate together. Month-end investments receive returns before month-end contributions.

Shared household cash budget each month is max(buy housing outflow, rent housing outflow); both contribute the unused portion to their portfolio. This explicitly assumes income can cover the higher housing expense; affordability is not validated. No additional savings or salary is modeled. Starting portfolios differ because of purchase/rental initial costs. Balances can decrease with negative returns, but no borrowing funds investment.

Sale: price at month end less proportional and fixed sale costs and remaining mortgage. Negative proceeds represent debt owed; do not clamp away negative equity. Buy net worth = buy portfolio + sale proceeds; rent net worth = rent portfolio.

Economic cost: cumulative housing payments less cumulative principal repaid, plus initial costs; buy also includes hypothetical selling costs. This excludes capital gains and investment returns and is separate from net worth.
Building depreciation reduces the modeled property value and sale equity. It is not a second cash payment: do not add it again to mortgage/ownership outflows or deduct it twice from net worth. The legacy `buyEconomicCostYen` cash-cost summary still excludes asset-value changes, including depreciation; use net worth for the complete buy/rent comparison.

Break-even: first observed monthly transition from negative buy-minus-rent net worth to nonnegative. Already ahead at month 0 is labeled separately. Also report the earliest month nonnegative through the remaining horizon, and number of sign transitions. No future extrapolation beyond horizon. Net worth ties use a 0.01 JPY tolerance. Floating-point internal values are retained; display currency rounded to yen by the host without recalculating.

Exclusions: mortgage tax credits, capital-gains taxes, investment taxes, depreciation allowances, insurance incidents, major repairs beyond entered fees, moving/refundable deposits, variable-rate resets, inflation-adjusted values. Add applicable costs to explicit inputs only when compatible; otherwise disclose unsupported modeling requirements and do not claim completeness.
