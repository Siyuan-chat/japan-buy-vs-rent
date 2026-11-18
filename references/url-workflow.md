# Listing URL analysis

For a public SUUMO resale-condominium detail URL or Mitsubishi Estate Home Network mansion detail URL, call `bvr_analyze_url` first. Supply `url` alone, plus optional terms already confirmed by the user. Do not request price, area, a JSON case, actual property tax, or comparable rent before calling it.

Arguments use JPY, annual decimal interest/returns, integer months. Optional `financing` contains downPaymentYen, annualInterestRate and termMonths; `holdingPeriodMonths`, `initialLiquidAssetsYen` and `annualInvestmentReturnRate` can be omitted or unknown. Do not reuse private parameters from old fictional tests. The tool's planning profile labels missing financing/return/capital assumptions. `includeMonthlyTimeSeries` defaults false; true includes every monthly row.

The tool uses the web's exact implementation: canonical target URL → bounded HTTPS retrieval → exact-unit extraction → same-building rent search/detail verification → nearby/same-station search if needed → preparation → validation/freeze → depreciation simulation → sensitivity. It does not need a host browser, API key or user-supplied case file. Personal financial terms are merged only after public research and never sent to listing sites.

Read `research` for source URLs, target facts, listing/access dates, comparable unit size/layout/lease/fees, exclusions and warnings. Unconfirmed recurring fees are explicitly budgeted. Ended, stale, mismatched or recommended listings are not evidence for the target price. A fixed-term lease informs today's comparable rent with disclosed replacement-tenancy assumptions; it does not establish a ten-year lease.

`frozenCase` contains the complete case and source evidence. `preparation` contains validation, filled fields/methods/ranges, hypothetical-capital warning and scenarioDefinition; the duplicate propertyCase and raw request are omitted in this tool. `result` contains monthly cost, decision/checkpoints, liquidation/net worth and break-even. `sensitivity` contains the tested alternatives. Retain the returned frozenCase unchanged for further `bvr_analyze`/`bvr_scenario` calls.

Report a usable conditional comparison. Distinguish FACT, ESTIMATE and ASSUMPTION; explain whether savings are hypothetical and whether sensitivity reverses the leader. Default valuation holds land constant and depreciates the current building allocation over remaining life. Do not predict house-price trends or double-charge depreciation as a cash expense.

Source failures return `isError: true` with codes such as INVALID_LISTING_URL, UNSUPPORTED_LISTING, SOURCE_UNAVAILABLE, SOURCE_CHANGED, ENDED_LISTING or LISTING_FIELDS_MISSING. They are not completed analyses. Do not repeatedly retry an unchanged blocked source or use a different recommended property. For an unsupported source, the host may read the user's original page with available tools, then use bvr_prepare/local tools. Request alternative readable material only if the original cannot be read. If no admissible rentals are found after research, successful output explicitly labels the broad rent budget; never call it researched market rent.

Only this tool is networked (`openWorldHint: true`, read-only, not idempotent because listings change). The other six tools remain local. All calls return JSON and never save case files, execute page scripts, log in or bypass access restrictions.
