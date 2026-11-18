# Assumptions and versioning

The financial core has no silent defaults. `bvr_prepare` and the CLI `prepare` command add explicit, versioned resale-condominium cost budgets and future scenarios with provenance/ranges before freezing; see [completion policy](completion-policy.md). Preserve supplied values. An explicit zero means an exclusion and must be disclosed.
Rates are annual effective rates except loan interest, which uses nominal annual rate divided by 12.
Core sensitivity v1 is an engineering stress preset: in depreciation mode it changes land allocation ±0.2 (clipped to 0–1), investment return ±0.02, loan nominal interest +0.01, comparable rent ×0.9 and ×1.1; one factor changes at a time. Legacy explicit-growth inputs retain their old growth-rate stress for API compatibility. The minimal-input workflow uses depreciation and its returned completion definition, not house-price trend scenarios. Ranges are not calibrated confidence intervals or forecasts.
Scenarios use the same engine; derived evidence states the patch and inherits base provenance. Scenario changes cannot bypass validation or liquidity constraints.
Financial semantics changes require an engine version change; schema incompatibility requires a schema version change.
