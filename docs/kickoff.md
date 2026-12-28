# Kickoff tutor

`web/kickoff.html` helps a newcomer add something to the OSE wiki. It runs in the browser with no account, server or API key. The conversation happens in whatever chatbot the person already uses.

1. The person picks a starter part or one of the 301 house modules.
2. For every module, the page shows the full scope from the pinned housing registry, including exclusions. It links to the current registry and module library so a reviewer can check for changes.
3. They pick one of the eleven Iconic CAD schemas and copy the prompt into a chat with image and web access. It asks for an introduction, an inventory, a record of sources and frames reviewed, and an explicit list of gaps. A newcomer can leave all builder decisions open.
4. They save the requested files separately and paste just the block from `OSE WIKI DRAFT` through `END OF DRAFT` back. The page stops a measurement that does not say how it was taken, or a source with no address. Each chat adds to one schema file.
5. The page names the file by OSE's convention, links to the wiki upload page, and writes the text for the discussion page.

One chat fills one schema, so a prompt carries only that schema's facts and questions. The page keeps the answers between chats and gives them to the next prompt. **The whole module** puts everything in one longer chat.

For each library asset the prompt requests a machine-readable schema, a Python compiler, a code validator, output, an output validator, and a MediaWiki gallery following [ICHL-015](https://wiki.opensourceecology.org/wiki/ICHL-015). The separate About the module chat and starter parts only collect facts. The page does not run code from a chat.

[Water meter](../web/kickoff.html?about=ICHL-011) opens on geometry. Its two albums and water log come from [the published example](https://wiki.opensourceecology.org/wiki/ICHL-011). Verify access in the source report. A plain-text copy of a slide cannot substitute for its photographs. If the chat cannot open them, use authorized local images or mark the gap. Keep unverified dimensions explicit and all preview geometry out of fabrication.

The page checks the form of a draft. It cannot tell whether a measurement is true, so a reviewer still reads the discussion page.

## Files

| File | What it is |
|---|---|
| `web/data/kickoff/parts.json` | The starter parts: known sizes with sources, sizes to measure, open questions. Edit by hand. |
| `web/data/kickoff/ICHL-*.json`, `modules.json` | Made from `library/ichl/briefs` by `python scripts/kickoff_modules.py`. Run it after a brief changes. |
| `web/data/kickoff/schemas.json` | The eleven schemas and their fields, from `library/ichl/briefs/fields.json`. Made by the same script. |
| `library/ichl/text-copies.json` | OSE documents that have a plain-text copy a chatbot can open |
| `web/js/kickoff-core.js` | The prompts, the draft reader, the schema file, the wiki text, and the box shape |
| `web/js/wiki-file.js` | File names and wiki links |
| `web/cad/starter/elbow-2in-draft.step` | Made by `freecadcmd scripts/elbow_draft.py` |

## The schema file

`ose.module-schemas/1` holds what is known about one module, sorted into the schemas:

```json
{"schema": "ose.module-schemas/1", "module": {"id": "ICHL-011", "name": "Water Meter", "wiki_page": "Water Meter"},
 "by": "…", "date": "2026-12-26", "status": "for review",
 "schemas": {"geometry": {"title": "Parametric CAD Geometry",
   "added": [{"field": "parts", "kind": "seen", "text": "…", "where": "…"}],
   "known": [{"field": "dimensions", "text": "…", "source": {"title": "…", "url": "…"}}],
   "questions": [{"field": "variants", "text": "…"}]}}}
```

`added` is new from this person. `known` is what OSE's documents already said. This file is the input for writing a module's compiler schema. Check each library asset for an existing compiler and its review status.

## Starter parts

- **Electrical box.** Ten caliper sizes make an `ose.part/1` file for Make a part, which draws it and writes a FreeCAD macro. The page compares the inside volume with the 20 cubic inches on the label. Wings, cable openings and rounded corners are not drawn.
- **2 inch PVC elbow.** OSE already has a file. The draft uses Charlotte Pipe's published sizes. Its inside diameter, bend radius and socket outside diameter are assumed, and are the sizes the page asks for.
- **Drill and impact driver.** A measuring sheet only. DeWalt publishes the length, and OSE's own models are not confirmed.
