# Production Pages acceptance — 2026-12-07 JST

Status: PARTIAL_OBSERVED; full release acceptance remains OPEN.

Target: https://siyuan-chat.github.io/japan-buy-vs-rent/calculator/
Homepage: https://siyuan-chat.github.io/japan-buy-vs-rent/
Release commit: `5d39883dce3c1443debcb3031017b9abb2a81017`.
Browser: connected Microsoft Edge; live HTTPS production UI, no mocks or result injection.

## Deployment evidence

Both workflows at the release commit completed successfully on December 1:
- [Pages deployment](https://github.com/Siyuan-chat/japan-buy-vs-rent/actions/runs/46552859352)
- [Deterministic core CI](https://github.com/Siyuan-chat/japan-buy-vs-rent/actions/runs/46552859343)

These are historical CI results, not newly rerun tests. The live content was exercised separately below; deployed asset hashes were not reconciled in this session.

## Observed checks

| Check | Result | Observation |
| --- | --- | --- |
| Calculator loads directly | PASS | Japanese form and initial result placeholder render over HTTPS. |
| Homepage and calculator navigation | PASS | Homepage primary link opens the expected calculator URL. |
| Empty submission | PASS | Japanese purchase-price error, focus on price, no computed result. |
| Form sample button | PASS | 6400万円, 70㎡, 2007, 640万円 down payment, 2%, 35 years, 10 years. |
| Standard sample calculation | PASS | Buy ¥9,033,892; rent ¥19,294,513; difference ¥-10,260,621; rent leads. |
| Completion disclosure | PASS | 16 completed fields, adopted values/ranges, land 60%, remaining life 28 years, rent proxy disclosure. |
| Results and scenarios | PASS | Chart, checkpoint table, no-crossing text and 15 sensitivity rows render. |
| Changed-input stale results | PASS | Changing interest from 2 to 0 removes the prior result before recalculation. |
| Explicit zero interest | PASS | Payment ¥137,143; buy ¥14,893,991; rent ¥14,164,527; difference ¥729,464; first crossing month 109. |
| JSON preview | PASS | Preview contains request, explicit zero interest, frozen hash, monthly results and scenarios. |
| Alternate sample button | PASS | Initial result-region sample button produces the standard sample result. |
| Mobile width | PASS, structural only | 390×844 viewport; document scrollWidth 375 before/after sample calculation; result heading visible. No screenshot-based visual assessment recorded. |
| Clear | PASS | Returns to initial result placeholder. |
| Fresh calculator state | PASS | Later fresh navigation showed empty price. Reload was performed, but its input value was checked via HTML attribute rather than live value; reload-specific clearing is not conclusively verified. |
| Browser console | PASS, bounded | No error/warning entries returned for the mobile test tab. |

## Outstanding acceptance gates

- Real JSON download and byte/content equality: NOT VERIFIED. Attempted download-event wait plus save click caused a browser request timeout and session reset. This is a tooling observation, not proof of an application defect or successful download.
- Export → clear → import → recalculate equality, malformed/unsupported JSON and recovery: NOT RUN.
- Production browser vs CLI complete monthly/scenario parity: NOT RUN in this session. Historical local engine evidence does not substitute for this check.
- Reload-specific clearing using live input values: needs a conclusive check.
- Desktop/mobile screenshots and visual review, keyboard navigation/accessibility, additional browser families: NOT RUN.
- Network privacy and deployed-asset provenance: NOT VERIFIED; UI disclosure alone is not network evidence.

## Reproduction and closeout

Use synthetic data only. Repeat the two sample calculations above; compare displayed values with the saved JSON. Save a real file, parse it, import it into a cleared calculator, rerun with identical settings and deeply compare monthly and scenario results excluding intentionally variable metadata. Test malformed JSON and recover with a valid export. Replay the frozen input against the release CLI. Inspect 390px and desktop layouts visually, verify reload with live `.value`, and capture network traffic during calculation to confirm no input transmission. Record evidence and statuses before changing this report to PASS.

No application or financial formula changes were made. This document records observed production behavior and explicitly leaves unexecuted gates open.
