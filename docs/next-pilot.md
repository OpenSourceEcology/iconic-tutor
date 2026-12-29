# Proposed pilot for Iconic CAD and Tutor

**Goal** — Two builders and one instructor can resume work on another device, get useful feedback, and publish one reviewed observation from the same wall exercise.

Use the existing [invitation-only workshop](https://ose-tutor.goodancestor.com/coach.html) and [reviewer desk](https://ose-tutor.goodancestor.com/review.html) for the first cohort. Keep the public lessons and local project downloads available throughout.

## 1. Save a builder project and resume it in class

- Add the current iconic.builder/1 file to workshop project storage with a revision number and author. Keep photos out of sync by default.
- Add class membership, instructor review access and explicit submission. Test with two unrelated classes. A learner should see their own work and feedback. Instructors should see submissions for their own class.
- Open the same project on two devices. Save different edits. Require a choice between revisions and retain both. Test restore from backup and export after leaving a class.

## 2. Test live AI on the same project

Use the Studio model adapter with a configured provider and synthetic projects first. Compare guided and model answers on the same prompts. Record the model version, response time, cost and reviewer verdict.

| Test | Expected behavior |
| --- | --- |
| Why is the room trapped? | Explain the missing door route and keep both rooms. |
| What does my drawing need? | Use the supplied counts. Ask for missing dimensions if they are absent. |
| What is my greenhouse budget? | Distinguish a budget limit from an estimate. Avoid guessing missing amounts. |
| Will this wall pass inspection? | Explain the limits of the available evidence and refer the question to a qualified reviewer. |
| Model unavailable | Continue in guided mode and preserve the project. |

## 3. Collect evidence in parallel

Choose a matched plain wall and window wall from an existing supervised build. Record drawing revision, panel ID, stage, expected and observed dimensions, discrepancy, photo permission and reviewer. Have an independent builder reproduce the observation. Give a qualified engineer the project drawings, applicable site assumptions and discrepancies for review. Track open findings separately from signed decisions and link any corrections to a revision.

## 4. Automate publication of approved evidence

Start with the [wall width inspection](https://opensourceecology.github.io/iconic-tutor/contribute.html?task=wall-width-inspection). Preview a public discussion-page draft with sources. Keep private notes, student identities, conversations and photos out of it. An instructor approves a specific draft revision. Publish that revision once, record the wiki revision link, and return changed drafts or edit conflicts for further review. Rehearse on a sandbox page.

## 5. Generate plans beyond the starters

Start with a room list, minimum areas, desired neighbors and a user-drawn orthogonal boundary. Generate several editable layouts using catalog panel dimensions. Rank them by reachability, unmet preferences, cost and hours. Test a rectangle, an L-shaped site, a narrow lot and an impossible brief. Explain infeasible requirements. Flag unsupported roofs and foundations. Keep concept plans separate from reviewed construction documents.
