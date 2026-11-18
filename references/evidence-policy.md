# Evidence policy

FACT: observed price or fee from an identified listing or supplied document.
USER INPUT: personal budget, financing terms, and intended occupancy supplied by the user.
ESTIMATE: comparable rent or other estimated quantity with source, method, and uncertainty in note.
ASSUMPTION: disclosed system/user future scenario, explicit exclusions, or budgeted costs. System assumptions do not imply personal approval, beliefs or actual liquidity. `bvr_prepare` records their method and range; estimates remain distinct from facts.

Use source identifiers, retrieval dates, and page/section locators. Keep evidence for alternatives and resolve conflicts explicitly; never average conflicting source facts.
The engine blocks explicit unresolved conflicts and requires matching provenance for each numerical input. It cannot determine whether an asserted source is truthful or whether a host actually obtained user consent; the host remains responsible.
Differing retained values for a computational field also block analysis until an explicit `resolutions` record selects an evidenced value and gives the confirmed reason. Do not remove alternatives merely to make validation pass. An assumption that supersedes a fact must be selected explicitly and resolved in the same way.
If documents change, create a new draft and freeze. Do not edit an old frozen artifact or inherit its validation result.
