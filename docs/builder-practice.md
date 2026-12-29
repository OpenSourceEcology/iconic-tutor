# Builder practice

The Academy, Part Bench, Wall Coach and Village share a local skill record on the same browser origin. Open **My portfolio** in the learning path to see each goal. Opening a page does not award a skill.

## Part Bench

Choose a starter and open **Check the shape**. **Reverse engineer this part** shows measurements derived from the current model. Reconstruct the controlling dimensions and choose the explanation for how two dimensions relate. A wrong reconstruction gets a comparison against the resolved model. Repeating the comparison gives a clue, then the target size. Download a matching reconstruction as an editable part. This exercise leaves the current drawing intact.

The separate Part Bench skill comes from sending the drawing to the practice shop. It requires the rebuilt part to match without missing, conflicting, redundant or misplaced dimensions.

## Wall Coach

Watch the sequence, then select **Build it yourself** and choose each group in order. After an error or hint, the practice session progresses through a question, a translucent demonstration and the answer. Complete a fresh run without hints or errors for credit. The window and plain walls count separately. A front elevation is available automatically without WebGL.

Choose a CAD panel to see its assembly and material list. The two reference walls earn skills. In Part Bench, save the left side stud and follow the link to the wall lesson. **Preview my Part Bench stud** substitutes your part for a matching left stud or king stud in the viewer. If sizes differ, compare the three dimensions shown. This leaves the CAD design and material list unchanged.

Open **Workshop photos and checks** and select a contribution ZIP from CAD’s Workshop log. Select a recorded panel and step through the lesson to see its observations, photos and peer feedback alongside the tool prompts. The photos stay in this tab.

The model is a sequencing exercise. Illustrated fasteners and glazing are schematic. Consult the project's actual drawings and specifications for shop work.

## CAD and Village

Complete a CAD mission and send the home to Village. The CAD skill is recorded when Village successfully imports that home with the mission flag set. Completing all campus checks together earns the Village skill.

## Choosing the next exercise

**My portfolio** shows eight skills. Its practice log keeps up to 40 recent retries, hints and follow-up completions from the bench, wall lesson and advanced exercises. The recommendation highlights the most frequent unresolved topic, choosing the most recent one when counts tie. Completing the skill clears that recommendation and keeps its history.

Two optional challenges become available in the portfolio as you progress.

- **Resize a part** unlocks after reverse engineering. Use a new stud length to predict the positions of the middle bolt, centering pin and upper bolt. The tutor checks answers against the resized part model.
- **Framing takeoff** unlocks after both wall builds. Compute full studs, header plies and net window wall sheathing area for an order of panel pairs. The answers come from the CAD member lists.

Each challenge gives a hint for the first incorrect field. All three answers must match to earn the skill. Start again to practice with a randomized order or length.

## Peer and instructor review

Download a portfolio with a name or alias. This JSON summary contains the latest milestones, project names, dates, counts and recent practice history. Reviewers can open multiple files to compare completion by skill, write individual feedback and download reviewed copies to return. To resume on another browser, open one portfolio and select **Merge into my skills**. The newest entry for each skill wins. Opening a file for review alone leaves your own record unchanged.

Open several files to group learners by unresolved topic. Open a builder project and choose **Inspect project work** to review the part, regenerated shop drawing, drawing checks, campus plan and the lowest floor of imported homes. Orange and blue indicate door and window openings. The campus preview uses the current cabin library. If the source revision differs, the campus cannot be verified.

**Download review** returns the same kind of file you opened, including your feedback. A reviewed builder project retains all saved design data, notes and conversations. Share it only with the intended recipient. Files are local and editable. Skill records are self-reported.

## Updating the wall models

The browser loads the generated module `web/js/coach-walls.js` directly. To regenerate it, use Node 22+ with Iconic CAD checked out in `../iconic-cad` next to this repository.

```sh
node scripts/generate_coach_walls.mjs
node scripts/generate_coach_walls.mjs --check
node tests/skills.mjs
```

The generator includes 17 SEH wall panels, including two legacy entries. It uses CAD's assembly steps, stock depths, sheathing thickness and aperture definition. It checks that the stage list includes every enumerated member exactly once. Coordinates and extents are in millimeters.

Run `node scripts/verify_skills.mjs` against the Pages preview or set `STUDIO_PAGES_URL` to a running Tutor URL ending in a slash. It exercises practice, guided retries, reverse engineering, export, class comparison, feedback and restore in Chromium with and without WebGL.

## One file across the editors

**My portfolio → Download builder project** saves a local snapshot of the latest saved Part Bench part and drawing, Village project, imported CAD sources and skill summary. Select the house to open in CAD if there are several. This combines saved work from the browser. Check the displayed names to avoid mixing unrelated projects. A builder project contains design details, village notes and conversations. For class progress alone use **Download portfolio**.

Open the same JSON file separately in Part Bench, CAD or Village to recover the corresponding section. In My portfolio, use **Open portfolios** to review or merge the skills. The schema is `iconic.builder/1`. The original documents are under `bench`, `village` and `portfolio`. The selected `homeId` points to a source in `village.customHomes`. Photos and peer records from CAD travel separately in its workshop ZIP.

**Ask Tutor** offers rule-based explanations using your current saved drawing, milestone record and village. Opening it from CAD adds a snapshot of the mission goal and panel count. The last ten exchanges stay in this browser. Use **Clear history** to remove them.

On the Studio server with a configured model, **Use Studio AI** sends your question, up to three recent exchanges and design summaries to that model. The checkbox starts off. Guided feedback remains available if the model fails. Use one Tutor origin throughout a session. Changing host or port switches browser storage.

To check the whole path, serve CAD's web directory on port 8080 and Tutor's web directory on port 4173, then run `node scripts/verify_builder_project.mjs` from the Tutor repository. The test opens three challenges, checks Undo and Redo, and reopens the downloaded project in each editor.
