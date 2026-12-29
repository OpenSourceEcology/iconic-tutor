# Iconic Tutor

Learn by composing a design, changing a source component, inspecting real CAD,
and leaving a reusable contribution. This early OSE demo includes a house
wall-layout lesson, a motor mounting-plate lesson and a twelve-cabin village lesson.

- Smooth icon dragging, pan/zoom, drop snapping, keyboard placement and undo.
- XYZ movement/rotation handles, exact coordinates, and bounding-box stacking.
- Live plate-size sliders beside the model, assembled/exploded views and visible hole alignment.
- Real FreeCAD variants with a separate before/after view and dimensional report.
- A tutor that remembers the lesson conversation and project goal, sees the
  current composition, and links answers to curated wiki and schema sources.
- Portable projects, FreeCAD exports and contribution ZIPs with provenance.

Derived from Iconic CAD by Collin DeSantis and Open Source Ecology.
See [attribution and source records](NOTICE.md) and [AGPL-3.0](LICENSE).

## Future Builders Academy

Explore the [next pilot plan](docs/next-pilot.md) and [download the sample projects and models](https://github.com/OpenSourceEcology/iconic-cad/tree/main/examples/builder).

See [Builder status and limitations](docs/builder-status.md) for the cross-project checklist. See [Builder practice](docs/builder-practice.md) for wall exercises, the shared CAD project file and class review. See [Village scenarios](docs/village-tutor.md) for the campus models.

[The Academy](https://opensourceecology.github.io/iconic-tutor/) takes one part from a spoken or typed description to a printed house set: describe it, check the shape, draw it, use it in a wall, print the house set. The [part bench](https://opensourceecology.github.io/iconic-tutor/bench.html) runs in the browser and accepts any part made from a block or a profile with holes, notches and angled ends. Its drawing check builds the part again from the drawing alone and lists every size the shop would have to guess.

[Part and drawing files](docs/part-format.md) are JSON. Starter parts are in `web/data/bench/`. Run `node scripts/verify_bench.mjs` against a Pages preview to test the whole route.

[Mark up a drawing](https://opensourceecology.github.io/iconic-tutor/markup.html) puts dimensions and labels on one wall panel and keeps them as [rules about its pieces](docs/drawing-rules.md), so they carry to every other panel.

## Add to the wiki with a chatbot

`web/kickoff.html` gives a newcomer a prompt for each of the eleven Iconic CAD schemas to use in any chatbot, collects the drafts into one schema file, and guides them through putting it on the wiki. It starts with three parts: an electrical box, a 2 inch elbow, and the drill and driver. See [docs/kickoff.md](docs/kickoff.md).

## Document a part

Open [the parts tutor](http://127.0.0.1:8766/parts.html) in a running Studio or visit `/parts.html` on an invited workshop. Choose an MPL category, part name and using module. The workshop shares part IDs and category sequence numbers across contributors. Each contributor can resume their own project, save evidence for the eleven schemas, and download a wiki draft. The static walkthrough keeps field notes in the current browser. Choose **Bring my notes into the workshop** to sign in, compare notes with the part record and save a selection. Existing notes can be kept, appended to or replaced.

The parts page links to the ICHL-302 registry entry, a measured double-door variant extracted from the Maysville 1.3k FreeCAD master, and the separate ICHL-276 garage header. The expandable inventory identifies seven source assemblies and gives each solid its dimensions and candidate lumber section. The worked left-trimmer record includes an editable model and eleven schema artifacts. Use FreeCAD Python with `scripts/build_trimmer_reference.py` to regenerate its reference ZIP. To reproduce the measurements, run `scripts/extract_maysville.py MASTER.FCStd` with FreeCAD Python.

The [Slides workbench](http://127.0.0.1:8766/slide-icons.html) reads a public Slides link or a local PowerPoint export. It supports rectangular stock labels and the two editable truss groups on Marcin’s example slide. Set the physical origin for each group and preview the named solids. Download an editable FreeCAD macro, or set `STUDIO_FREECAD_PYTHON` for direct FCStd export. The truss recipe follows the [OSE truss icon specification](https://docs.google.com/presentation/d/1UWzIanNFRqPP5td7yyYe-ZYHQwtEC-d2u8VBY6wPIfs/edit#slide=id.g3b402761d0c_0_30) for a single-chord geometry study.

## Author an ICHL module

Open the [hosted workshop](https://ose-tutor.goodancestor.com/coach.html) or the [reviewer desk](https://ose-tutor.goodancestor.com/review.html) with your pilot invitation. [Builder and reviewer handoff](docs/workshop-handoff.md)

If you have built a module, the [module interview](https://ose-tutor.goodancestor.com/extract.html) asks what the wiki does not already say about it, one question at a time, by voice or keyboard. Each answer is kept in your words and becomes the starting point for whoever documents that module. [How the interview works](docs/expert-interview.md)

Start with the [OSE module tutor](https://opensourceecology.github.io/iconic-tutor/coach.html). Follow one wall from source evidence through all eleven schemas to a wiki handoff. The public walkthrough runs in a browser. A [hosted workshop](docs/coach-workshop.md) or [personal Studio](http://127.0.0.1:8766/coach.html) adds conversation, confirmed edits and real CAD generation.

For a single wiki contribution, open the [wall fastening question](https://opensourceecology.github.io/iconic-tutor/contribute.html?task=wall-fastening) or the [window opening question](https://opensourceecology.github.io/iconic-tutor/contribute.html?task=window-opening). Compare the evidence, prepare a proposed answer or an open question, and copy a draft for the module discussion. [Contributor pilot and review exercise](docs/wiki-contribution-pilot.md)

Start the browser authoring workspace with Git, Python 3.11+ and Node.js 22+.

```sh
python3 scripts/setup_ichl.py
python3 scripts/studio_server.py
```

Open [Module authoring](http://127.0.0.1:8766/author.html). ICHL-015 includes eleven guided procedures, versioned projects, OC16 and OC24 wall generation, named drawing dimensions, compiler feedback, and downloadable review packages. See the [setup and contributor walkthrough](docs/ichl-authoring.md).

## Try the composition interface

Python 3.11+ is sufficient for the committed catalog:

```sh
python3 scripts/studio_server.py
```

Open http://localhost:8766/studio.html. The catalog supports composition and
exports without FreeCAD installed. New variant generation requires the setup
below. Without a model, the tutor uses clearly identified guided explanations.

## GitHub Pages

GitHub Pages hosts the browser demo at
`https://opensourceecology.github.io/iconic-tutor/` once the Pages workflow deploys.
It supports both scenes, live plate-size previews, 3D placement, built-in guided
explanations, portable projects and export of existing CAD geometry. It cannot
run the Python/FreeCAD worker or a private model endpoint. The hosted UI labels
this mode and links back to the full local setup.

The `GitHub Pages` workflow checks the code, builds a static artifact, tests it
under the `/iconic-tutor/` subpath and deploys only the web files plus license
notices. Repository Settings → Pages should use **GitHub Actions** as the source.
Future pushes to `main` redeploy automatically.

To verify the Pages artifact locally:

```sh
python3 scripts/build_pages.py
python3 -m http.server 8777 --bind 127.0.0.1 --directory reports/pages-preview
# In another terminal, after installing Playwright/Chromium:
node scripts/verify_pages.mjs
```

Full generation and AI can run on your local machine or a separately hosted
backend. The current backend serves the UI and API together; it is not exposed
by the Pages deployment. API credentials remain outside the static artifact.

## Enable real generation

The repository includes a pinned, unchanged subset of Iconic CAD's housing
compiler in `upstream/iconic-cad` and its own motor-mount geometry recipe. Install Node 20+ and Python capable of importing FreeCAD/Part.
A tested macOS option is a conda-forge FreeCAD 1.1.3 / Python 3.11 environment.

```sh
conda create -y -p /absolute/path/freecad-env -c conda-forge --override-channels freecad=1.1.3 python=3.11
export STUDIO_FREECAD_PYTHON=/absolute/path/freecad-env/bin/python
export PYTHONPATH=/absolute/path/freecad-env/lib
python3 scripts/studio_server.py
```

For AI questions and parameter proposals, also set `STUDIO_LLM_BASE_URL` and
`STUDIO_LLM_MODEL` to an OpenAI-compatible Chat Completions service supporting
JSON responses. `STUDIO_LLM_API_KEY` is optional and stays on the server.
Start the service after setting these variables. To share over your LAN, add
`--host YOUR_LAN_IP`; the default is loopback.

Legacy Axis regeneration requires `STUDIO_GVCS_ROOT` pointing to the
`collections/gvcs` directory in OpenSourceEcology/vcs-library at commit
`9c3f5520c963951961c723f8d7340c9d7c8ddbff`. This is also needed to rebuild the full
catalog, which retains legacy parts for portable-project compatibility.

Regenerate the catalog with `python3 scripts/studio_server.py --bake` after
compiler changes. `STUDIO_ICONIC_ROOT` can point to a complete Iconic CAD checkout
instead of the bundled snapshot. The snapshot manifest identifies its revision
and file hashes; generated recipes retain their actual compiler hashes.

## Verify

```sh
npm ci
npm test
python3 -m pip install -r requirements-dev.txt
python3 -m pytest tests -q
npx playwright install chromium
# With the local FreeCAD service running:
npm run test:browser
"$STUDIO_FREECAD_PYTHON" scripts/verify_studio_freecad.py
```

The browser suites exercise both real generation journeys, exported projects,
continuous dragging, single-step undo, touch cancellation, camera stability,
and tutor persistence. The FreeCAD check reopens the actual browser exports and
independently checks transforms, dimensions, volumes and contribution compilers.
Reports and screenshots are local under `reports/studio-browser`.

## Scope

The house is a wall-layout study. The motor lesson uses a simplified motor
reference based on a supplier drawing and original demo rails/adapter geometry.
A 60 mm plate misses the rails; widening it to 90 mm aligns the outer holes while
preserving the motor pattern. Nominal alignment is checked; material, fasteners,
tolerances and strength remain unreviewed. Previous Axis studies are preserved,
but their spacer mating location remains unresolved. See NOTICE.md.

The tutor uses a small curated source set, not general wiki retrieval. It fills
parameter proposals for review; it does not run generated code or publish edits.
Contributions are portable drafts, not automatically installed library entries.

See [the detailed walkthrough](docs/composition-studio.md).

## Village construction lesson

Open [the village tutor on GitHub Pages](https://opensourceecology.github.io/iconic-tutor/village.html),
also linked from the [main Iconic Tutor page](https://opensourceecology.github.io/iconic-tutor/).
The development server is at `http://100.66.110.49:8766/village.html` on Tailscale.
Arrange twelve two-story cabins using the
supplied FreeCAD model, guided site planning, dynamic icon palettes and plan/3D
views. The 31 VCS assembly icons and 301 ICHL registry icons are loaded with
search and project filters, and are visible but disabled until models are available.
See [village walkthrough and source notes](docs/village-tutor.md).

## Wiki and FreeCAD learning paths

The main page now links two browser-only guided paths:

- [Wiki cleanup and design sharing](https://opensourceecology.github.io/iconic-tutor/learn.html?track=wiki): careful manual edits, wikibot mission selection and proposal review, wiki-page drafts and VCS inclusion requests.
- [FreeCAD and OSE Library Workbench](https://opensourceecology.github.io/iconic-tutor/learn.html?track=freecad): desktop orientation, installation, compiling an entry, applying exposed parameters, validation and schema export.

Both include understanding checks, contextual questions and locally saved progress.
The contribution workspace downloads wikitext/Markdown and opens an unsubmitted
GitHub issue form. It never posts edits, uploads files, runs CAD or installs entries.
Wikibot access may require operator assistance; the lessons remain usable offline
after loading even when that service is unavailable. Draft storage is browser-local,
not account-synced. Download drafts for backup.

Guidance was checked against the wikibot mission/review implementation and the
workbench and VCS contribution guides on 2026-09-12. The workbench's manual install,
document binding and schema export behavior are intentional parts of the lessons.
Run `node scripts/verify_learning.mjs` against the static Pages preview to test both
paths, persistence, safe drafts, downloads, mobile layout and main-page links.

On the part tutor’s handoff step, submit the selected project revision for registry review. The workshop checks the wiki index and candidate page, records the source revisions, and lets an invited reviewer reuse an existing ID, propose a new one, or return it for evidence. The review queue retains the submitted version as the author continues editing. Applying the draft to MediaWiki is a contributor action.

## Mini OSE Book

[Read the source-linked introduction](https://opensourceecology.github.io/iconic-tutor/book.html)
from the new landing-page story feature or lesson 06. Six short editorial chapters
connect mission, learning, design tools, project proposals, replication and an
invitation to contribute. The founder-selected reading trail covers sixteen wiki
pages, distinguishes outlines from substantive sources, and marks only verified
wiki OSE Canon categorization. This is a draft introduction, not an official canon
declaration or a funding/engineering claim.

Readers can save reading progress locally, search/filter sources, download the
complete Markdown book, print/save a PDF, and draft their own source-aware story.
No story is transmitted, no wiki page is tagged, and no funding request is sent.
Run `node scripts/verify_book.mjs` against the static Pages preview for regression
checks. Book text is CC BY-SA 4.0; application software keeps its existing license.

### Start with one SH4 finding

The [part walkthrough](https://opensourceecology.github.io/iconic-tutor/parts.html) offers six items from the 6-Walls sheet in the [SH4 master BOM](https://docs.google.com/spreadsheets/d/1GqRsHKrpSahzMiWSgLGvGiv0XvfEQAaoPbE6rJ1ipnY/edit#gid=746796462). Cite a row and look for a matching photo or CAD object. An unresolved question can go to a reviewer. The part path prioritizes geometry, rationale, BOM, drawings, interfaces and icons. Every schema stays accessible. Module lessons retain their existing order.

Check the [MPL-ICHL Registry](https://wiki.opensourceecology.org/wiki/MPL-ICHL_Registry) for a permanent ID. A workshop slug is shared locally. Only an independent reviewer can accept a proposed link to a wiki ID. The workshop does not assign permanent numbers or write to the wiki.

The source browser indexes the [library inventory](https://wiki.opensourceecology.org/wiki/Existing_Part_Libraries_at_OSE) and [Future Builders Academy knowledge base](https://wiki.opensourceecology.org/wiki/Iconic_Learning_for_the_Future_Builders_Acadamy). Titles and groupings come from OSE contributors under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The index retains revision numbers. Word counts approximate visible text, excluding the table of contents. A short page may point to a much longer external resource. With beautifulsoup4 installed, run `python scripts/index_learning.py reports/ose-index --refresh` and review the JSON diff before publishing a refresh.

The comparison menu pairs a worksheet cell with an editable slide that uses the same label. The draft slug and suggested category help contributors open the same question. Compare the two records before using a shared name as evidence of part identity. The invitation workflow carries citations with the field note.

### Find and cite a CAD source

Open [Search CAD files](https://opensourceecology.github.io/iconic-tutor/parts.html#cad) from **All tools**. Filter by file name, format or collection. **Use as source** opens a draft. Choose the part name and category, then add the citation in the evidence lesson. Check the object name, revision, permissions and dimensions independently. A file may contain multiple assemblies.

The December 2026 index in `web/data/coach/cad-sources.json` combines the OSE library survey and the [Civilization Starter Kit](https://starterkit.goodancestor.com/#files) wiki snapshot. Each entry links to the source page and identifies the indexed file or archive member by SHA-256. Source pages may change. The collection shows one route to a file. It does not classify the part. OSE wiki attribution and license are above. No CAD from this index is served by the tutor.

Run `node scripts/verify_parts.mjs` against the Pages preview to check the menu, deep links, CAD search and citation flow.
