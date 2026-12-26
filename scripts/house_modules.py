"""Sort the 303 ICHL modules by family, by what one house needs, and by where their sizes come from.

    python3 scripts/house_modules.py           # rewrite library/ichl/house/modules.json and print the summary
    python3 scripts/house_modules.py --check   # fail if the committed file is out of date

One house is the Maysville Seed Eco-Home 4. "need" and "sheet" are proposals in library/ichl/house/needs.tsv.
Each quote there must appear in OSE's published module breakdown and each object pattern must match the measured
house model, or this script stops. Sizes from the model are the sizes that were drawn for that house. They say
nothing about fasteners.
"""
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import module_brief

ROOT = Path(__file__).resolve().parents[1]
HOUSE = ROOT / "library/ichl/house"
OUT = HOUSE / "modules.json"
NEEDS = ("house", "garage", "site", "option", "none")
SHEETS = ("build", "layout", "diagram", "install", "task", "guide")
HEADER = 11.25  # a wall panel with a member this deep has an opening in it

# Sheets the house editor prints now, by ICHL module. Panel ids are its library entries.
EDITOR = {"ICHL-015": ["wall_4x8_2x6_16oc", "wall_4x8_2x6_24oc", "wall_3x8.5_2x6_16oc"],
          "ICHL-016": ["window_4x8_2x6_36x48", "window_4x9_2x6_36x48", "window_4x10_2x6_36x48"],
          "ICHL-023": ["iwall_4x8_2x4_16oc", "iwall_4x8_2x4_24oc", "iwall_3x8.5_2x4_single", "idoor_4x8_2x4_38x83"],
          "ICHL-302": ["door_4x8_2x6_38x83", "door_out_4x8_2x6_38x83", "double_door_8x9_2x6_72x78", "sliding_8x8_2x6_72x80"],
          "ICHL-276": ["garage_20x13_2x6_194x85"]}


def needs(path=HOUSE / "needs.tsv"):
    rows = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line or line.startswith("#"):
            continue
        number, need, sheet, quote, objects, note = (None if cell == "-" else cell for cell in line.split("\t"))
        key = "ICHL-" + number
        if key in rows or need not in NEEDS or sheet not in SHEETS:
            raise ValueError(f"needs.tsv: {line}")
        rows[key] = {"need": need, "sheet": sheet, "quote": quote, "objects": objects, "note": note}
    return rows


def matches(members, pattern, note):
    found = [o for o in members["objects"] if re.search(pattern, " / ".join(o["path"]), re.I)]
    if note in ("with header", "without header"):
        deep = lambda o: any(abs(x - HEADER) < .01 for s in o["solids"] for x in s["size"])
        found = [o for o in found if deep(o) == (note == "with header")]
    return found


def build():
    families = json.loads((module_brief.BRIEFS / "families.json").read_text(encoding="utf-8"))["families"]
    family = {m: f["key"] for f in families for m in f["members"]}
    icons = json.loads((ROOT / "web/data/village/ichl-registry.json").read_text(encoding="utf-8"))["icons"]
    names = {i["id"]: i["name"] for i in icons} | {"ICHL-302": "Door Framing", "ICHL-303": "Drywall"}
    members = json.loads((HOUSE / "sh4-members.json").read_text(encoding="utf-8"))
    listed = " ".join(" ".join(json.loads((HOUSE / "work-breakdown.json").read_text(encoding="utf-8"))["boxes"]).split())
    table = needs()
    if set(table) != set(names):
        raise ValueError(f"needs.tsv and the registry differ: {sorted(set(table) ^ set(names))}")
    rows = []
    for key in sorted(table):
        row = table[key]
        if row["quote"] and " ".join(row["quote"].split()) not in listed:
            raise ValueError(f"{key}: OSE's breakdown does not say {row['quote']!r}")
        found = matches(members, row["objects"], row["note"]) if row["objects"] else []
        if row["objects"] and not found:
            raise ValueError(f"{key}: nothing in the house model matches {row['objects']!r}")
        path = module_brief.path_for(key)
        state = {}
        if path.is_file():
            brief = json.loads(path.read_text(encoding="utf-8"))
            state = {f: any(module_brief.settled(s) for s in r) for f, r in module_brief.by_field(brief).items()}
        sizes = "model" if found else "brief" if state.get("dimensions") else None
        rows.append({"id": key, "name": names[key], "family": family.get(key), "need": row["need"], "sheet": row["sheet"],
                     "listed_as": row["quote"], "sizes": sizes, "objects": row["objects"], "object_count": len(found),
                     "solid_count": sum(len(o["solids"]) for o in found), "brief": bool(state),
                     "joints_noted": bool(state.get("joints")), "editor_panels": EDITOR.get(key, []), "note": row["note"]})
    return {"format": "ose-house-modules/1", "status": "proposed", "house": members["house"], "modules": rows}


def summary(data):
    rows, out = data["modules"], []
    drawn = [r for r in rows if r["need"] in ("house", "garage") and r["sheet"] in ("build", "layout")]
    count = lambda field, among: ", ".join(f"{sum(r[field] == v for r in among)} {v or 'no source'}" for v in dict.fromkeys(r[field] for r in among))
    out.append(f"{len(rows)} modules. Need: {count('need', rows)}.")
    one = [r for r in rows if r["need"] in ("house", "garage")]
    out.append(f"One house with its garage: {len(one)}. Sheets: {count('sheet', one)}.")
    out.append(f"Drawn sheets (build and layout): {len(drawn)}. Sizes: {count('sizes', drawn)}. The house editor prints {sum(bool(r['editor_panels']) for r in drawn)}.")
    out.append(f"{'family':34}{'drawn':>6}{'model':>6}{'brief':>6}{'none':>6}{'joints':>7}")
    groups = {}
    for r in drawn:
        groups.setdefault(r["family"] or "(no family)", []).append(r)
    for name, g in sorted(groups.items(), key=lambda kv: (-sum(r["sizes"] == "model" for r in kv[1]), kv[0])):
        n = lambda v: sum(r["sizes"] == v for r in g)
        out.append(f"{name.removeprefix('family:'):34}{len(g):6}{n('model'):6}{n('brief'):6}{n(None):6}{sum(r['joints_noted'] for r in g):7}")
    return "\n".join(out)


if __name__ == "__main__":
    data = build()
    text = json.dumps(data, ensure_ascii=False, indent=1) + "\n"
    if "--check" in sys.argv:
        if not OUT.is_file() or OUT.read_text(encoding="utf-8") != text:
            sys.exit("library/ichl/house/modules.json is out of date. Run scripts/house_modules.py.")
    else:
        OUT.write_text(text, encoding="utf-8")
    print(summary(data))
