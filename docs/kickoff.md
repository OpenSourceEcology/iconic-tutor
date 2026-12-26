# Kickoff tutor

`web/kickoff.html` helps a newcomer add something to the OSE wiki. It runs in the browser with no account, server or API key. The conversation happens in whatever chatbot the person already uses.

1. The person picks a starter part or one of the 301 house modules.
2. The page shows what OSE has, with sources, and what is missing.
3. They copy a prompt into a chatbot. It asks one question at a time and may not supply sizes, prices or sources itself.
4. They paste the draft back. The page stops a measurement that does not say how it was taken, or a source with no address. Then it gives them wiki text for the discussion page.

The page checks the form of a draft. It cannot tell whether a measurement is true, so a reviewer still reads the discussion page.

## Files

| File | What it is |
|---|---|
| `web/data/kickoff/parts.json` | The starter parts: known sizes with sources, sizes to measure, open questions. Edit by hand. |
| `web/data/kickoff/ICHL-*.json`, `modules.json` | Made from `library/ichl/briefs` by `python scripts/kickoff_modules.py`. Run it after a brief changes. |
| `web/js/kickoff-core.js` | The prompt, the draft reader, the wiki text, and the box shape |
| `web/cad/starter/elbow-2in-draft.step` | Made by `freecadcmd scripts/elbow_draft.py` |

## Starter parts

- **Electrical box.** Ten caliper sizes make an `ose.part/1` file for Make a part, which draws it and writes a FreeCAD macro. The page compares the inside volume with the 20 cubic inches on the label. Wings, cable openings and rounded corners are not drawn.
- **2 inch PVC elbow.** OSE already has a file. The draft uses Charlotte Pipe's published sizes. Its inside diameter, bend radius and socket outside diameter are assumed, and are the sizes the page asks for.
- **Drill and impact driver.** A measuring sheet only. DeWalt publishes the length, and OSE's own models are not confirmed.
