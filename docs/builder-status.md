# Iconic CAD and Tutor implementation report

Release checklist · December 29, 2026

## Try the connected workflow

1. In CAD, open **Build budget** and try “$35,000, four volunteers, three weeks, two bedrooms and a greenhouse”. Select **Use brief**. Compare the three sizes, edit one and select **Save rates in project**.
2. Choose **Place in Village** to include the current project estimate. Choose **Open in CAD** on an imported home to resume editing. In Tutor, use **My portfolio → Download builder project** to keep the design, latest saved part, campus and progress together.
3. Try the left side stud in Part Bench, then open the wall lesson and compare it with a catalog panel. For physical evidence, open a CAD contribution ZIP under **Workshop photos and checks**.
4. In Village, save the current project before starting **Winter challenge · 24 people**. Follow the repair hints and inspect individual homes to find shortages.

The sample 36 ft starter has 825 ft² and returned $33,741.73 and 296.25 person-hours with the default volunteer brief. That gives ten workdays for four people at eight hours each. This is an illustrative estimate. The east growing room has extra windows and a conventional roof. Its performance as a greenhouse has not been measured.

## Coverage and remaining work

| Area | Available locally | Limits and remaining work |
| --- | --- | --- |
| CAD placement and repairs | Snap guides, joint markers, preview, apply and undo for compatible swaps, straight gaps and corners | Level 1 only for automatic repairs. Matching runs have a 24-panel limit per leg. Complex junctions need manual review. |
| Rooms and circulation | Fixture-based suggestions, manual names, door connections and unreachable-room checks | Grid approximation. No clearance, stair, accessibility or code analysis. |
| Design and materials | Brief reader, starter variants, pin and compare, whole-build rates, crew days and pooled cuts | Recognizes common phrases and existing starter patterns. No arbitrary floor-plan synthesis, guaranteed optimal cuts, local quotes or trade scheduling. |
| Roof and visualization | Flat, shed and gable framing, estimates, build playback, walk mode, opening doors, PNG and Blender scene | Rectangular roof envelope and simplified ground-floor collisions. No structural design or verified physical assembly. |
| Design exchange | Optional roof decks in IFC and roof solids in FreeCAD. Editable CAD source travels with the Village model. | Village simplifies geometry and fixtures. Desktop FreeCAD and commercial BIM import still need hands-on checks. |
| Tutor | Eight skills, practice history, adaptive hints, reverse engineering, resizing, takeoff, ghost demonstrations and guided answers | Guided answers cover known topics. Optional Studio AI was tested with a simulated model. A live model and unrestricted component explanations remain unverified. |
| Wall Coach and field work | 17 CAD panels including two legacy panels, stage explanations, stock lists, matching Bench stud preview, tool prompts, photos and peer notes | Two reference panels award wall skills. Fit checks compare dimensions only. Bench edits do not rewrite CAD. Workshop photos come from user ZIPs. A complete real-build photo library and shop trial remain outstanding. |
| Builder and class review | Local profile, editable portfolio, grouped practice needs, project inspection, returned feedback and contribution ZIPs | File exchange only. No account sync, live class roster, certified achievements or automatic wiki publication. Photos travel separately. |
| Village | Power and water connectivity, depletion by home, food, cash, build phases, paths and a 90-day winter mission with one array offline | Equal occupancy and daily averages. No hourly weather, seasonal harvests, utility sizing or habitability verification. |

Use the same browser profile, host and port for Tutor pages. Export work before changing devices. Review saved rates, names, photos, notes and conversations before sharing.

## Verification

CAD JavaScript and Python suites, Tutor JavaScript and Python suites, and the CAD-to-Coach catalog comparison passed. Chromium exercises covered Part Bench, all panel selections with and without WebGL, guided practice, instructor review, CAD repairs, budget and project round trips, and the winter mission. Workshop photo matching used a test image. On a sample gable export, IfcOpenShell validated the IFC schema and OpenCascade checked 28 FreeCAD roof solids. A Blender sample rendered locally.

See [Builder practice](builder-practice.md) and [Village scenarios](village-tutor.md). The companion CAD repository includes the design and export guide in `docs/builder-workflow.md`.
