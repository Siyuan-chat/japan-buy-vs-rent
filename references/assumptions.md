# Assumptions and versioning

No Japan-specific transaction-cost or tax defaults are encoded in v1. Purchase and sale costs must be supplied as explicit totals/rates with provenance. An explicit zero means an exclusion and must be disclosed.
Rates are annual effective rates except loan interest, which uses nominal annual rate divided by 12.
Core sensitivity v1 is an engineering stress preset: property growth ±0.02, investment return ±0.02, loan nominal interest +0.01, comparable rent ×0.9 and ×1.1; one factor changes at a time. These are not forecasts, calibrated confidence intervals, or market defaults.
Scenarios use the same engine; derived evidence states the patch and inherits base provenance. Scenario changes cannot bypass validation or liquidity constraints.
Financial semantics changes require an engine version change; schema incompatibility requires a schema version change.
