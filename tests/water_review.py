# /// script
# requires-python = ">=3.11,<3.13"
# dependencies = ["cadquery==2.6.1"]
# ///
"""Run uv run tests/water_review.py to check the model and published artifacts."""
import json
import sys
import tempfile
from pathlib import Path

folder = Path(__file__).resolve().parents[1] / "web/data/water"
sys.path.insert(0, str(folder))
sys.dont_write_bytecode = True
import water

schema = json.loads((folder / 'ICHL-011.json').read_text())
with tempfile.TemporaryDirectory() as tmp:
    water.compile_review(schema, Path(tmp))
    for name in ['report.json', 'mesh.json', 'ICHL-011.wiki.txt']:
        assert (Path(tmp)/name).read_bytes() == (folder/name).read_bytes(), name
report = json.loads((folder / "report.json").read_text())
assert report['step_solids'] == len(schema['parts']) == 19
assert schema['parameters']['meter_length']['status'] == 'placeholder'
assert set(schema['parts']) >= {'tap','meter','cover','left','right','brace','valve','house','lid'}
assert all(schema['sources'][ref].startswith('https://') for _, ref in schema['parts'].values())
pieces = water.build(schema)
flow = 'tap inlet left pack_in meter pack_out right stub reducer pipe valve house'.split()
for x, y in zip(flow, flow[1:]):
    assert pieces[x].distance(pieces[y]) < 1e-5, (x, y)
for key, bad in [('pit_od', 80), ('meter_length', 0), ('setter_rise', 1200), ('downstream_sdr', 1)]:
    value = schema['parameters'][key]['value']
    schema['parameters'][key]['value'] = bad
    try:
        water.build(schema)
        raise AssertionError(key)
    except ValueError:
        schema['parameters'][key]['value'] = value
print("Water geometry, STEP, inventory, continuity and clearance tests passed")
