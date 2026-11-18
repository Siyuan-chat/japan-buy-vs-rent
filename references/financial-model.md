# Financial model 0.1.0

This is an explicit initial model specification; the pasted product brief did not define these formulas. No empirical tax or market parameters are asserted.
The 2026-11-18 implementation review independently reconciled cash flows, opportunity cost, sale equity and crossings without changing these formulas. See [review and accounting identities](../docs/financial-model-review.md) for scope, reproducible Decimal checks and observed fixes.

Month 0: both alternatives start with identical liquid assets. Buy pays down payment and purchase costs; rent pays nonrefundable rental initial costs. Assets must cover both. Property begins at purchase price; loan begins at price minus down payment. Both are liquidated hypothetically at each checkpoint, including month 0.

Mortgage: fixed nominal annual rate / 12, monthly annuity, zero-rate branch principal / term. Cash purchase has zero mortgage. Each month interest accrues on opening principal; principal repayment reduces balance. Final payment settles residual. No adjustable-rate schedule or refinancing.

Price and investment: annual effective change converted via `(1+r)^(1/12)`. Current-month rent and ownership costs use opening-month escalated amounts. Fees, insurance, and property tax are spread monthly; all ownership costs escalate together. Month-end investments receive returns before month-end contributions.

Shared household cash budget each month is max(buy housing outflow, rent housing outflow); both contribute the unused portion to their portfolio. This explicitly assumes income can cover the higher housing expense; affordability is not validated. No additional savings or salary is modeled. Starting portfolios differ because of purchase/rental initial costs. Balances can decrease with negative returns, but no borrowing funds investment.

Sale: price at month end less proportional and fixed sale costs and remaining mortgage. Negative proceeds represent debt owed; do not clamp away negative equity. Buy net worth = buy portfolio + sale proceeds; rent net worth = rent portfolio.

Economic cost: cumulative housing payments less cumulative principal repaid, plus initial costs; buy also includes hypothetical selling costs. This excludes capital gains and investment returns and is separate from net worth.

Break-even: first observed monthly transition from negative buy-minus-rent net worth to nonnegative. Already ahead at month 0 is labeled separately. Also report the earliest month nonnegative through the remaining horizon, and number of sign transitions. No future extrapolation beyond horizon. Net worth ties use a 0.01 JPY tolerance. Floating-point internal values are retained; display currency rounded to yen by the host without recalculating.

Exclusions: mortgage tax credits, capital-gains taxes, investment taxes, depreciation allowances, insurance incidents, major repairs beyond entered fees, moving/refundable deposits, variable-rate resets, inflation-adjusted values. Add applicable costs to explicit inputs only when compatible; otherwise disclose unsupported modeling requirements and do not claim completeness.
