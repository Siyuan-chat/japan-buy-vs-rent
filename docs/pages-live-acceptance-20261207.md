# Production Pages acceptance — 2026-12-07 JST

Status: PASS for the tested production calculator paths in Edge and Chromium.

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

## Automated closeout

[Passing production Chromium run](https://github.com/Siyuan-chat/japan-buy-vs-rent/actions/runs/47732481733). The table above records the earlier manual Edge session. The workflow downloaded the sample export, checked its text against the preview, recovered from malformed JSON, reimported the downloaded file and reproduced the full result and sensitivity objects. Both objects also matched the repository's Node comparison engine. Reload cleared the live purchase-price value and result. The page emitted zero HTTP(S) requests during the sampled calculation, download and replay interval. Desktop and mobile screenshots and the synthetic JSON are attached to the run. Screenshot capture was automated. Manual visual review and additional browser families are outside this run.
