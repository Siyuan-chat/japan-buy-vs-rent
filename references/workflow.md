# Workflow and CLI

Draft → validated draft → research/user resolution → analysis-ready → frozen → simulation → scenarios → explanation.
Incomplete drafts are valid containers but cannot be frozen. Validation returns `schemaValid`, `analysisReady`, `missingCriticalFields`, `researchableMissingFields`, `conflictingFields`, and `warnings`.
Public research happens before final personal-input questions; retain the user's source priority.

Commands: `validate`, `freeze`, `analyze`, `scenario`, `version`.
All stdout is one JSON value. Diagnostics go to stderr. Exit codes: 0 success, 2 schema invalid, 3 incomplete case, 4 invalid freeze/integrity, 5 simulation failure, 6 invalid scenario.
Output files are created exclusively: choose a fresh filename rather than overwriting evidence.
Run every command from the repository root or invoke its absolute script path.

Do not force progress across a failed state. Distinguish missing inputs, invalid structure, source conflict, and runtime failure.
