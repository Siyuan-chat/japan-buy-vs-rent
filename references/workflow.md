# Workflow and CLI

Supported listing URL → `bvr_analyze_url` → source/estimate review → explanation. This tool performs public target/rental research and the full workflow below. Price, area and case JSON are not user prerequisites. See [URL workflow](url-workflow.md). Files and unsupported original pages read by the host use the draft/CLI path below.

Draft → public research → documented completion/scenarios → validated analysis-ready → frozen → simulation → scenarios → explanation.
Incomplete drafts are valid containers but cannot be frozen. Validation returns `schemaValid`, `analysisReady`, `missingCriticalFields`, `researchableMissingFields`, `conflictingFields`, and `warnings`.
Minimize personal-input questions. Research public fields and use `bvr_prepare`/CLI `prepare` for missing cost budgets and future scenarios. Preserve user terms; unknown personal assets permit a hypothetical-capital comparison but not affordability approval. Source conflicts still require resolution. Read [completion policy](completion-policy.md).

Commands: `prepare`, `validate`, `freeze`, `analyze`, `scenario`, `version`. `prepare` returns `{propertyCase, scenarioDefinition, ...}`; save those nested objects for subsequent commands, not the whole wrapper.
All stdout is one JSON value. Diagnostics go to stderr. Exit codes: 0 success, 2 schema invalid, 3 incomplete case, 4 invalid freeze/integrity, 5 simulation failure, 6 invalid scenario.
Output files are created exclusively: choose a fresh filename rather than overwriting evidence.
Run every command from the repository root or invoke its absolute script path.

Do not force progress across a failed state. Distinguish missing inputs, invalid structure, source conflict, and runtime failure.
