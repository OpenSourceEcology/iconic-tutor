export const FT = 304.8;
export const CABIN_ID = "vcs_cabin_13x13_two_story";
export const WIKI = "https://wiki.opensourceecology.org/wiki/Village_Construction_Set";
export const SOURCES = [
  { title: "Village Construction Set · icon library", url: WIKI },
  { title: "301 ICHL icons · gallery", url: "https://wiki.opensourceecology.org/wiki/301_ICHL_Icons" },
  { title: "301 ICHL icons · registry", url: "https://wiki.opensourceecology.org/wiki/Registry_for_the_301_ICHL_Icons" },
  { title: "Campus cabin requirements", url: "https://docs.google.com/document/d/12_IVKSW9nyVd7IEcWdcFKTnYZS_FlcaYooM3YBeR-Rw/edit" },
  { title: "Cabin specifications · source CAD", url: "https://drive.google.com/drive/folders/1RaxQKtPVD2EWIfH2x34ccKwUKbcFWWv1" },
  { title: "Cabin concepts · two stories + deck", url: "https://docs.google.com/presentation/d/1lhz7eqToB9vXJuHkz3y4ySXMoaB32VcU_R6oFI1ypXw/edit?slide=id.g3f82e373ec9_0_0" },
];
// Placeable VCS village modules (dimensions in feet, conceptual 2D + 3D shapes).
export const VILLAGE_MODULES = {
  kitchen:            { name: "Kitchen",                   short: "Kitchen",  w: 16, d: 12, h: 10, shape: "kitchen",    fill: "#f2e2c4", stroke: "#9e7337", color3d: "#d9b98b", roofColor: "#5a6672" },
  bath_shower:        { name: "Bath / Shower",             short: "Bath",     w: 12, d: 12, h: 10, shape: "bath",       fill: "#d4e8f0", stroke: "#4c7f99", color3d: "#b5d1dc", roofColor: "#4f6f80" },
  production_kitchen: { name: "Production Kitchen",        short: "Prod Kit", w: 24, d: 16, h: 12, shape: "kitchen",    fill: "#f0d9b5", stroke: "#8f5f24", color3d: "#d6ad78", roofColor: "#4f5c68" },
  hallway:            { name: "Hallway",                   short: "Walkway",  w: 16, d: 6,  h: 9,  shape: "canopy",     fill: "#e6eadb", stroke: "#7a8966", color3d: "#b5966d", roofColor: "#9cc9de" },
  pv:                 { name: "PV",                        short: "Solar PV", w: 16, d: 10, h: 6,  shape: "solar",      fill: "#cddcf0", stroke: "#315b8e", color3d: "#2e4e78", roofColor: "#4b79b5" },
  power_wall:         { name: "Power Wall",                short: "Power",    w: 8,  d: 6,  h: 8,  shape: "battery",    fill: "#f5e3b8", stroke: "#a0751c", color3d: "#e5e8ed", roofColor: "#7a5b1e" },
  heat_pump:          { name: "Heat Pump",                 short: "Heat Pmp", w: 6,  d: 4,  h: 5,  shape: "hvac",       fill: "#e5e7ec", stroke: "#606c7a", color3d: "#b0bac4", roofColor: "#6e7985" },
  water_storage:      { name: "Water Storage",             short: "Cistern",  w: 10, d: 10, h: 9,  shape: "cistern",    fill: "#c5e4f3", stroke: "#2f7499", color3d: "#5ea2c7", roofColor: "#3a7699" },
  water_purification: { name: "Water Purification Module", short: "Water Pur",w: 8,  d: 8,  h: 8,  shape: "water_tech", fill: "#cde8f0", stroke: "#377b8f", color3d: "#7eb8c9", roofColor: "#467a8a" },
  biodigester:        { name: "Biodigester",               short: "Digester", w: 10, d: 10, h: 7,  shape: "digester",   fill: "#d9e8cf", stroke: "#4c7a3d", color3d: "#6d995b", roofColor: "#466b38" },
  pump_vault:         { name: "Pump Vault",                short: "Pump Vlt", w: 6,  d: 6,  h: 5,  shape: "water_tech", fill: "#d3e1e8", stroke: "#4a6c7d", color3d: "#829fad", roofColor: "#526f7d" },
  tree_module:        { name: "Tree Module",               short: "Tree",     w: 12, d: 12, h: 16, shape: "tree",       fill: "#c7e0b4", stroke: "#3f7a32", color3d: "#4c8a3d", roofColor: "#7c5a3c" },
  grow_box:           { name: "Grow Box",                  short: "Greenhse", w: 12, d: 6,  h: 7,  shape: "greenhouse", fill: "#d6e8be", stroke: "#588234", color3d: "#8a6744", roofColor: "#5d9941" },
  grow_column:        { name: "Grow Column",               short: "Grow Col", w: 6,  d: 6,  h: 7,  shape: "garden",     fill: "#d0e6b8", stroke: "#4b7d2c", color3d: "#669c47", roofColor: "#4a7a30" },
  living_wall:        { name: "Living Wall",               short: "Liv Wall", w: 12, d: 3,  h: 8,  shape: "garden",     fill: "#c9e2b3", stroke: "#44782e", color3d: "#5c9442", roofColor: "#3e6e2c" },
  retaining_wall:     { name: "Retaining Wall",            short: "Ret Wall", w: 20, d: 3,  h: 4,  shape: "rect",       fill: "#dcd8cf", stroke: "#6e685d", color3d: "#9b9589", roofColor: "#757067" },
  septic_fertigation: { name: "Septic Fertigation",        short: "Fertigat", w: 16, d: 10, h: 2,  shape: "garden",     fill: "#d1e3c4", stroke: "#4f7a44", color3d: "#6d9960", roofColor: "#4b753f" },
  gas_collection:     { name: "Gas Collection",            short: "Biogas",   w: 8,  d: 8,  h: 8,  shape: "digester",   fill: "#e8dfc2", stroke: "#8a7538", color3d: "#c7b67f", roofColor: "#8c7a42" },
  utility_wall:       { name: "Utility Wall",              short: "Utility",  w: 10, d: 4,  h: 8,  shape: "battery",    fill: "#d2e5e3", stroke: "#3b7570", color3d: "#7fb3ad", roofColor: "#477872" },
  // Placeable 301-ICHL campus & site icons (matched by ICHL ID)
  ichl_deck:          { name: "Deck",                      short: "Deck",     w: 14, d: 10, h: 2,  shape: "deck",       fill: "#ead8be", stroke: "#8f6b3e", color3d: "#c49c6c", roofColor: "#9c7548", ichlId: "ICHL-025" },
  ichl_pv_array:      { name: "PV Array Modules",          short: "PV Array", w: 20, d: 12, h: 6,  shape: "solar",      fill: "#c8daf0", stroke: "#2c5587", color3d: "#2b4a73", roofColor: "#4574b0", ichlId: "ICHL-074" },
  ichl_inv_battery:   { name: "Inverter Battery",          short: "Battery",  w: 8,  d: 6,  h: 7,  shape: "battery",    fill: "#f3e1b6", stroke: "#996f1b", color3d: "#e2e6eb", roofColor: "#75571b", ichlId: "ICHL-145" },
  ichl_waterscape:    { name: "Waterscape",                short: "Pond",     w: 18, d: 14, h: 1.5,shape: "pond",       fill: "#b8dff2", stroke: "#256e96", color3d: "#4b9ec7", roofColor: "#2f7da3", ichlId: "ICHL-161" },
  ichl_driveway:      { name: "Driveway",                  short: "Driveway", w: 12, d: 24, h: 0.6,shape: "rect",       fill: "#dadbd6", stroke: "#696e67", color3d: "#9ea39c", roofColor: "#828780", ichlId: "ICHL-162" },
  ichl_trellis:       { name: "Trellis",                   short: "Trellis",  w: 16, d: 8,  h: 9,  shape: "canopy",     fill: "#d9e8cb", stroke: "#587d41", color3d: "#967652", roofColor: "#638c4b", ichlId: "ICHL-285" },
  ichl_float_deck:    { name: "Floating Deck",             short: "Flt Deck", w: 12, d: 12, h: 1.5,shape: "deck",       fill: "#ebd9bf", stroke: "#8a683b", color3d: "#bf9767", roofColor: "#9c784c", ichlId: "ICHL-291" },
};
export const MODULE_BY_ICHL_ID = Object.fromEntries(
  Object.entries(VILLAGE_MODULES).filter(([, v]) => v.ichlId).map(([k, v]) => [v.ichlId, k])
);
const MODULE_BY_NAME = Object.fromEntries(
  Object.entries(VILLAGE_MODULES).filter(([, v]) => !v.ichlId).map(([k, v]) => [v.name, k])
);

const names = ["Roof", "Wall", "Floor / Foundation", "Door", "Window", "Kitchen", "Bath / Shower", "Heat Pump", "Power Wall", "Utility Wall", "Pump Vault", "Horizontal Stackability", "Septic Fertigation", "Hallway", "Water Purification Module", "Water Storage", "Biodigester", "Gas Collection", "Retaining Wall", "Living Wall", "Grow Column", "Siding Module", "Grow Box", "Tree Module", "Production Kitchen", "Vertical Stackability", "PV", "Gutter", "Drywall", "Passive House Wall", "Utility Channel"];
export const ICONS = names.map((name, i) => {
  const moduleType = MODULE_BY_NAME[name] || null;
  const set = [7,8,26].includes(i) ? "energy" : [10,12,14,15,16,17,27].includes(i) ? "water" : [18,19,20,22,23].includes(i) ? "landscape" : "housing";
  const sets = i === 7 ? ["vcs", "energy", "climate"] : ["vcs", set];
  return { name, index: i, available: !!moduleType, moduleType, set, sets };
});
export const SETS = {all: "All library icons", vcs: "VCS · 31 assembly icons", ichl: "ICHL · 301 registry icons", housing: "Buildings & shared spaces", site: "Site & foundations", framing: "Framing & structure", envelope: "Roof & building envelope", water: "Plumbing, water & waste", energy: "Electrical & energy", climate: "HVAC & ventilation", interiors: "Interiors & finishes", tools: "Tools & build process", landscape: "Landscape & growing"};
export function filterIcons(icons,set,query='') {
  const q=query.trim().toLowerCase();
  return icons.filter(i=>(set==='all'||(i.sets||['vcs',i.set]).includes(set))&&`${i.name} ${i.id||''} ${i.wiki_target||''}`.toLowerCase().includes(q));
}
export const STEPS = [
  {title: "Understand the site", text: "Start with a site size and a name for your village. The rectangle is a planning boundary; north is up. Where are the entrance, slope, sun and existing trees? Record what you know before placing cabins.", set: "housing"},
  {title: "Arrange twelve cabins", text: "Try a courtyard or rows, then drag cabins to shape the village. Each icon is one complete two-story cabin. Select a cabin to rotate it or set its position in feet. The small triangle marks the front/porch side.", set: "housing"},
  {title: "Plan life between buildings", text: "Reserve room for daylight, shared outdoor space and weather-sheltered routes to bathrooms and kitchens. Call up water, energy or landscape icons to explore what belongs here. Grey icons are references awaiting placeable models. Capture your shared-space plan below.", set: "landscape"},
  {title: "Review the village", text: "Check the count, boundaries, overlaps and your chosen planning clearance. Revisit entrances and routes. Save the layout to continue later or export a plan for discussion. These checks describe geometry; stairs, utilities, terrain and engineering still need design.", set: "all"},
];
export const PATH_TYPES = {
  walkway: { label: "Sheltered walkway", color: "#6d7d59", dash: "" },
  water:   { label: "Water line",        color: "#2f7499", dash: "2.2 1.2" },
  power:   { label: "Power / PV line",   color: "#c4841c", dash: "1.2 1.0" },
};

// Parse an Iconic CAD v2 layout JSON into a placeable custom home definition.
// Older SEH exports have the nominal rough opening embedded in their module ID.
function cadOpening(w,run,h,horiz) {
  let a=w.aperture;
  if(!a) {
    const m=/^(window|door|door_out|idoor|double_door|sliding|garage)_\d+x\d+_2x[46]_(\d+)x(\d+)$/.exec(w.module);
    if(!m) return null;
    a={type:m[1],ro_w_in:Number(m[2]),ro_h_in:Number(m[3]),sill_in:m[1]==="window"?24:0};
  }
  const width=a.ro_w_in*25.4, height=a.ro_h_in*25.4, sill=(a.sill_in??0)*25.4;
  if(!(width>0 && width<run-1 && height>0 && sill>=0 && sill+height<h-1)) return null;
  return {kind:a.type==="window"?"window":"door",horizontal:horiz,width,height,sill};
}

export function parseIconicCadHome(raw, existing = []) {
  if (!raw || typeof raw !== "object") throw Error("Expected an Iconic CAD JSON object.");
  const list = Array.isArray(raw.entities) ? raw.entities : (Array.isArray(raw.modules) ? raw.modules : []);
  const walls = list.filter(e => e && (e.kind === "wall" || e.kind === "iwall" || e.module) &&
    typeof e.x_mm === "number" && Number.isFinite(e.x_mm) &&
    typeof e.y_mm === "number" && Number.isFinite(e.y_mm));
  if (!walls.length) throw Error("No wall modules found in this Iconic CAD file.");
  if (walls.length > 400) throw Error("Iconic CAD home exceeds the 400-wall import limit.");

  const levelZ = new Map([["L1", 0]]);
  if (Array.isArray(raw.levels)) {
    for (const lv of raw.levels) {
      if (lv && typeof lv.id === "string" && typeof lv.z_mm === "number" && Number.isFinite(lv.z_mm) && lv.z_mm >= 0) {
        levelZ.set(lv.id, lv.z_mm);
      }
    }
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = 0;
  const boxes = walls.map(w => {
    const dir = w.direction || w.dir || "north";
    const horiz = dir === "north" || dir === "south";
    const run = (typeof w.width_mm === "number" && Number.isFinite(w.width_mm) && w.width_mm >= 10 && w.width_mm <= 30000) ? w.width_mm : 1219.2;
    const dep = (typeof w.depth_mm === "number" && Number.isFinite(w.depth_mm) && w.depth_mm >= 10 && w.depth_mm <= 5000) ? w.depth_mm : (w.kind === "iwall" ? 88.9 : 150.8125);
    const bw = horiz ? run : dep, bd = horiz ? dep : run;
    const z0 = levelZ.has(w.level) ? levelZ.get(w.level) : (w.level === "L2" ? 2438.4 : 0);
    const h = (typeof w.height_mm === "number" && Number.isFinite(w.height_mm) && w.height_mm >= 300 && w.height_mm <= 10000) ? w.height_mm : 2438.4;
    const opening=cadOpening(w,run,h,horiz);
    minX = Math.min(minX, w.x_mm); minY = Math.min(minY, w.y_mm);
    maxX = Math.max(maxX, w.x_mm + bw); maxY = Math.max(maxY, w.y_mm + bd);
    maxZ = Math.max(maxZ, z0 + h);
    return { x0: w.x_mm, y0: w.y_mm, z0, x1: w.x_mm + bw, y1: w.y_mm + bd, z1: z0 + h, interior: w.kind === "iwall", opening };
  });

  const rawW = maxX - minX, rawD = maxY - minY;
  const wFt = Math.min(200, Math.max(4, Math.ceil((rawW / FT) * 10) / 10));
  const dFt = Math.min(200, Math.max(4, Math.ceil((rawD / FT) * 10) / 10));
  const hFt = Math.min(80, Math.max(8, Math.ceil((maxZ / FT) * 10) / 10));
  const padX = Math.max(0, (wFt * FT - rawW) / 2);
  const padY = Math.max(0, (dFt * FT - rawD) / 2);
  const norm = boxes.map(b => ({
    x0: Math.round(b.x0 - minX + padX), y0: Math.round(maxY - b.y1 + padY), z0: Math.round(b.z0),
    x1: Math.round(b.x1 - minX + padX), y1: Math.round(maxY - b.y0 + padY), z1: Math.round(b.z1),
    interior: !!b.interior, ...(b.opening ? {opening:b.opening} : {}),
  }));

  let n = 1;
  while (existing.some(h => h.id === `home-${n}`)) n++;
  const name = String(raw.project?.name || `Iconic Home ${n}`).trim().slice(0, 60) || `Iconic Home ${n}`;
  if (rawW>200*FT || rawD>200*FT || maxZ>80*FT) throw Error("Home exceeds 200 × 200 × 80 ft.");
  const r=raw.project?.roof;
  const roof=r && ["gable","shed","flat"].includes(r.style) && Number.isFinite(r.pitch) && r.pitch>=0 && r.pitch<=24
    ? {style:r.style,pitch:r.pitch} : undefined;
  return { id: `home-${n}`, name, short: name.slice(0, 10), w: wFt, d: dFt, h: hFt, walls: norm,
    ...(roof ? {roof}:{}), source:structuredClone(raw) };
}

export function moduleSpec(type, customHomes = []) {
  if (Object.hasOwn(VILLAGE_MODULES, type)) return VILLAGE_MODULES[type];
  if (typeof type === "string" && type.startsWith("custom:")) {
    const cid = type.slice(7);
    const h = (customHomes || []).find(x => x.id === cid);
    if (h) return { name: h.name, short: h.short || h.name.slice(0, 10), w: h.w, d: h.d, h: h.h, shape: "custom_home", fill: "#e6dff2", stroke: "#5b4885", color3d: "#c9b8e0", roofColor: "#63518c", customHome: h };
  }
  return null;
}

export const freshProject = (asset) => ({format: "iconic-village", version: 1, asset_id: CABIN_ID, source_revision: asset.source_revision,
  name: "A village of twelve", site: {width: 140, depth: 120}, gap: 10, setback: 0, step: 0, palette: "all", notes: "", shared: "", instances: [], features: [], customHomes: [], paths: [], conversation: []});
export function validateProject(p, asset) {
  const bounded = (n, a, b) => typeof n === "number" && Number.isFinite(n) && n >= a && n <= b;
  if (!p || p.format !== "iconic-village" || p.version !== 1 || p.asset_id !== CABIN_ID || p.source_revision !== asset.source_revision) throw Error("This file does not reference the installed village cabin revision.");
  if (typeof p.name !== "string" || !p.name.trim() || p.name.length > 120 || !bounded(p.site?.width,40,1000) || !bounded(p.site?.depth,40,1000) || !bounded(p.gap,0,100) || !Number.isInteger(p.step) || !STEPS[p.step] || !Object.hasOwn(SETS,p.palette)) throw Error("Invalid project name, site size, spacing or lesson step.");
  const setback = p.setback == null ? 0 : p.setback;
  if (!bounded(setback, 0, Math.min(p.site.width, p.site.depth) / 2 - 5)) throw Error("Invalid property setback.");
  if (![p.notes,p.shared].every(s=>typeof s === "string" && s.length <= 4000)) throw Error("Project notes must be under 4,000 characters.");
  if (!Array.isArray(p.instances) || p.instances.length > 12) throw Error("This lesson supports up to twelve cabins.");
  const ids = new Set();
  for (const i of p.instances) {
    if (!/^cabin-[a-zA-Z0-9-]{1,60}$/.test(i.id) || ids.has(i.id) || !bounded(i.x,-1000,2000) || !bounded(i.y,-1000,2000) || ![0,90,180,270].includes(i.rotation)) throw Error("Invalid or duplicate cabin placement.");
    ids.add(i.id);
  }
  const customHomes = p.customHomes == null ? [] : p.customHomes;
  if (!Array.isArray(customHomes) || customHomes.length > 10) throw Error("Village supports up to 10 imported Iconic CAD homes.");
  const homeIds = new Set();
  for (const h of customHomes) {
    if (!h || !/^home-[a-zA-Z0-9-]{1,40}$/.test(h.id) || homeIds.has(h.id) ||
        typeof h.name !== "string" || !h.name.trim() || h.name.length > 80 ||
        (h.short != null && (typeof h.short !== "string" || h.short.length > 24)) ||
        !bounded(h.w, 4, 200) || !bounded(h.d, 4, 200) || !bounded(h.h, 6, 80) ||
        !Array.isArray(h.walls) || !h.walls.length || h.walls.length > 400) {
      throw Error("Invalid imported Iconic CAD home definition.");
    }
    if (h.roof && (!["gable","shed","flat"].includes(h.roof.style) || !bounded(h.roof.pitch,0,24))) throw Error("Invalid home roof.");
    if (h.source !== undefined && (!h.source || typeof h.source!=="object" || Array.isArray(h.source))) throw Error("Invalid CAD source.");
    homeIds.add(h.id);
    for (const wl of h.walls) {
      if (!wl || typeof wl !== "object" ||
          !bounded(wl.x0, -1000, 100000) || !bounded(wl.x1, -1000, 100000) || wl.x1 <= wl.x0 ||
          !bounded(wl.y0, -1000, 100000) || !bounded(wl.y1, -1000, 100000) || wl.y1 <= wl.y0 ||
          !bounded(wl.z0, 0, 50000) || !bounded(wl.z1, 0, 50000) || wl.z1 <= wl.z0 ||
          typeof wl.interior !== "boolean") {
        throw Error("Invalid wall geometry inside imported Iconic CAD home.");
      }
      const a=wl.opening;
      if (a && (!["window","door"].includes(a.kind) || typeof a.horizontal!=="boolean" ||
          !bounded(a.width,.1,(a.horizontal?wl.x1-wl.x0:wl.y1-wl.y0)-.01) ||
          !bounded(a.sill,0,wl.z1-wl.z0) || !bounded(a.height,.1,wl.z1-wl.z0-a.sill-.01))) {
        throw Error("Invalid opening inside imported Iconic CAD home.");
      }
    }
  }
  const features = p.features == null ? [] : p.features;
  if (!Array.isArray(features) || features.length > 60) throw Error("Village supports up to 60 additional modules.");
  for (const f of features) {
    if (!f || !/^feat-[a-zA-Z0-9-]{1,60}$/.test(f.id) || ids.has(f.id) || !moduleSpec(f.type, customHomes) || !bounded(f.x,-1000,2000) || !bounded(f.y,-1000,2000) || ![0,90,180,270].includes(f.rotation)) {
      throw Error("Invalid or duplicate village module placement.");
    }
    ids.add(f.id);
  }
  const paths = p.paths == null ? [] : p.paths;
  if (!Array.isArray(paths) || paths.length > 80) throw Error("Village supports up to 80 infrastructure paths.");
  for (const seg of paths) {
    if (!seg || !/^path-[a-zA-Z0-9-]{1,40}$/.test(seg.id) || ids.has(seg.id) || !Object.hasOwn(PATH_TYPES, seg.kind) ||
        !bounded(seg.x1, -1000, 2000) || !bounded(seg.y1, -1000, 2000) || !bounded(seg.x2, -1000, 2000) || !bounded(seg.y2, -1000, 2000)) {
      throw Error("Invalid or duplicate village infrastructure path.");
    }
    ids.add(seg.id);
  }
  if (!Array.isArray(p.conversation) || p.conversation.length > 30 || p.conversation.some(m=>!m || !["user","assistant"].includes(m.role) || typeof m.content !== "string" || m.content.length > 6000)) throw Error("Invalid tutor conversation.");
  if (p.scenario !== undefined) {
    if (!p.scenario || typeof p.scenario !== "object" || Array.isArray(p.scenario)) throw Error("Invalid campus scenario.");
    for (const [key,value] of Object.entries(p.scenario)) {
      if (!Object.hasOwn(SCENARIO_FIELDS,key)) throw Error("Unknown scenario setting.");
      const [label,,min,max,step] = SCENARIO_FIELDS[key];
      if (!bounded(value,min,max) || (step===1 && !Number.isInteger(value))) throw Error(label+" must be between "+min+" and "+max+".");
    }
  }
  const out = structuredClone(p);
  if (p.features != null) out.features = structuredClone(features);
  if (p.customHomes != null) out.customHomes = structuredClone(customHomes);
  if (p.paths != null) out.paths = structuredClone(paths);
  return out;
}
export function featureEnvelope(f, customHomes = []) {
  const spec = moduleSpec(f.type, customHomes);
  if (!spec) return { x: f.x, y: f.y, w: 0, d: 0 };
  const swap = f.rotation % 180 !== 0;
  const w = swap ? spec.d : spec.w, d = swap ? spec.w : spec.d;
  return { x: f.x - w / 2, y: f.y - d / 2, w, d };
}
export function placeFeature(p, type, asset) {
  const customHomes = p.customHomes || [];
  const spec = moduleSpec(type, customHomes);
  if (!spec) throw Error("Unknown village module.");
  const features = p.features || [];
  if (features.length >= 60) throw Error("Up to 60 village modules can be placed.");
  let number = 1;
  while (features.some(f => f.id === `feat-${number}`)) number++;
  const w = spec.w, d = spec.d;
  const cx = p.site.width / 2, cy = p.site.depth / 2;
  const existing = [
    ...p.instances.map(i => envelope(i, asset)),
    ...features.map(f => featureEnvelope(f, customHomes)),
  ];
  const sb = p.setback || 0;
  const minX = sb, minY = sb, maxX = p.site.width - sb, maxY = p.site.depth - sb;
  const tryGrid = (stepX, stepY, minClear) => {
    const candidates = [];
    for (let y = minY + d / 2; y <= maxY - d / 2 + 1e-6; y += stepY) {
      for (let x = minX + w / 2; x <= maxX - w / 2 + 1e-6; x += stepX) {
        candidates.push({ id: `feat-${number}`, type, x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, rotation: 0 });
      }
    }
    candidates.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    for (const cand of candidates) {
      const a = featureEnvelope(cand, customHomes);
      if (a.x < minX - 1e-7 || a.y < minY - 1e-7 || a.x + a.w > maxX + 1e-7 || a.y + a.d > maxY + 1e-7) continue;
      const clear = existing.every(b => {
        const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w);
        const dy = Math.max(a.y - b.y - b.d, b.y - a.y - a.d);
        return !(dx < -1e-7 && dy < -1e-7) && Math.hypot(Math.max(0, dx), Math.max(0, dy)) >= minClear - 1e-7;
      });
      if (clear) return cand;
    }
    return null;
  };
  const found = tryGrid(Math.max(w / 2, 6), Math.max(d / 2, 6), Math.min(p.gap, 4))
    || tryGrid(4, 4, 1)
    || tryGrid(2, 2, 0);
  if (found) return found;
  throw Error(`No free placement was found for ${spec.name}. Move existing items or enlarge the site, then try again.`);
}
export function envelope(i, asset) {
  const swap = i.rotation % 180 !== 0;
  const w = asset.bounds[swap ? 4 : 3]/FT, d = asset.bounds[swap ? 3 : 4]/FT;
  return {x:i.x-w/2,y:i.y-d/2,w,d};
}
export function layout(p, asset, pattern) {
  if (!["courtyard","rows"].includes(pattern)) throw Error("Unknown arrangement.");
  const next = structuredClone(p), w=asset.bounds[3]/FT,d=asset.bounds[4]/FT,g=p.gap;
  const cx=p.site.width/2,cy=p.site.depth/2;
  next.instances = [];
  const add=(x,y,rotation)=>next.instances.push({id:`cabin-${next.instances.length+1}`,x,y,rotation});
  if (pattern === "rows") {
    for(let row=0;row<3;row++) for(let col=0;col<4;col++) add(cx+(col-1.5)*(w+g),cy+(row-1)*(d+g),0);
  } else {
    const sideX=2*w+2.5*g+d/2, sideY=(d+w+g*2)/2;
    for(let col=0;col<4;col++) {add(cx+(col-1.5)*(w+g),cy+sideY,0);add(cx+(col-1.5)*(w+g),cy-sideY,180);}
    for(let row=0;row<2;row++) {add(cx-sideX,cy+(row-.5)*(w+g),90);add(cx+sideX,cy+(row-.5)*(w+g),270);}
  }
  return next;
}
export function individualCabin(p, asset) {
  if (p.instances.length >= 12) throw Error("All twelve cabins are placed. Remove one before adding another.");
  // Document-local IDs need no secure-context browser API and cannot collide
  // with either imported IDs or the arrangement presets.
  let number = 1;
  while (p.instances.some(i => i.id === `cabin-${number}`)) number++;
  const w = asset.bounds[3]/FT, d = asset.bounds[4]/FT;
  const cx = p.site.width/2, cy = p.site.depth/2;
  const candidates = [];
  for (let row = -Math.ceil(cy/(d+p.gap)); row <= Math.ceil(cy/(d+p.gap)); row++) {
    for (let col = -Math.ceil(cx/(w+p.gap)); col <= Math.ceil(cx/(w+p.gap)); col++) {
      candidates.push({id:`cabin-${number}`, x:cx+col*(w+p.gap), y:cy+row*(d+p.gap), rotation:0});
    }
  }
  candidates.sort((a,b) => Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
  const existing = [
    ...p.instances.map(i => envelope(i,asset)),
    ...(p.features || []).map(f => featureEnvelope(f, p.customHomes || [])),
  ];
  const sb = p.setback || 0;
  for (const candidate of candidates) {
    const a = envelope(candidate,asset);
    if (a.x < sb - 1e-7 || a.y < sb - 1e-7 || a.x+a.w > p.site.width - sb + 1e-7 || a.y+a.d > p.site.depth - sb + 1e-7) continue;
    const clear = existing.every(b => {
      const dx = Math.max(a.x-b.x-b.w,b.x-a.x-a.w), dy = Math.max(a.y-b.y-b.d,b.y-a.y-a.d);
      return !(dx < -1e-7 && dy < -1e-7) && Math.hypot(Math.max(0,dx),Math.max(0,dy)) >= p.gap-1e-7;
    });
    if (clear) return candidate;
  }
  throw Error("No free placement was found at this clearance. Move existing cabins, reduce planning clearance or enlarge the site, then try again.");
}
export function review(p,asset) {
  const outside=[],overlaps=[],close=[];
  const sb = p.setback || 0;
  const minX = sb, minY = sb, maxX = p.site.width - sb, maxY = p.site.depth - sb;
  const boxes=p.instances.map(i=>envelope(i,asset));
  boxes.forEach((a,i)=>{
    if(a.x < minX-1e-7 || a.y < minY-1e-7 || a.x+a.w > maxX+1e-7 || a.y+a.d > maxY+1e-7) outside.push(i+1);
    for(let j=i+1;j<boxes.length;j++) {
      const b=boxes[j],dx=Math.max(a.x-b.x-b.w,b.x-a.x-a.w),dy=Math.max(a.y-b.y-b.d,b.y-a.y-a.d);
      if(dx < -1e-7 && dy < -1e-7) overlaps.push([i+1,j+1]);
      else if(Math.hypot(Math.max(0,dx),Math.max(0,dy)) < p.gap-1e-7) close.push([i+1,j+1]);
    }
  });
  const feats = p.features || [];
  if (!feats.length) return {count:p.instances.length,outside,overlaps,close};
  const featureOutside = [], featureOverlaps = [];
  const fboxes = feats.map(f => ({ id: f.id, name: moduleSpec(f.type, p.customHomes || [])?.short || f.type, box: featureEnvelope(f, p.customHomes || []) }));
  fboxes.forEach((fa, i) => {
    const a = fa.box;
    if (a.x < minX - 1e-7 || a.y < minY - 1e-7 || a.x + a.w > maxX + 1e-7 || a.y + a.d > maxY + 1e-7) featureOutside.push(fa.id);
    boxes.forEach((b, ci) => {
      const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w), dy = Math.max(a.y - b.y - b.d, b.y - a.y - a.d);
      if (dx < -1e-7 && dy < -1e-7) featureOverlaps.push([fa.id, `cabin ${ci + 1}`]);
    });
    for (let j = i + 1; j < fboxes.length; j++) {
      const b = fboxes[j].box;
      const dx = Math.max(a.x - b.x - b.w, b.x - a.x - a.w), dy = Math.max(a.y - b.y - b.d, b.y - a.y - a.d);
      if (dx < -1e-7 && dy < -1e-7) featureOverlaps.push([fa.id, fboxes[j].id]);
    }
  });
  return {count:p.instances.length,outside,overlaps,close,featureOutside,featureOverlaps};
}
function boxMesh(x0, y0, z0, x1, y1, z1) {
  const vertices = [
    x0,y0,z0, x1,y0,z0, x1,y1,z0, x0,y1,z0,
    x0,y0,z1, x1,y0,z1, x1,y1,z1, x0,y1,z1,
  ];
  const indices = [
    0,2,1, 0,3,2, // bottom
    4,5,6, 4,6,7, // top
    0,1,5, 0,5,4, // front
    2,3,7, 2,7,6, // back
    0,4,7, 0,7,3, // left
    1,2,6, 1,6,5, // right
  ];
  return { vertices, indices };
}

function prismMesh(cx, cy, rx, ry, z0, z1, sides = 10) {
  const vertices = [cx, cy, z0, cx, cy, z1];
  const indices = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
    vertices.push(x, y, z0, x, y, z1);
  }
  for (let i = 0; i < sides; i++) {
    const b0 = 2 + i * 2, t0 = b0 + 1;
    const b1 = 2 + ((i + 1) % sides) * 2, t1 = b1 + 1;
    indices.push(0, b1, b0, 1, t0, t1, b0, b1, t1, b0, t1, t0);
  }
  return { vertices, indices };
}

function tiltedPanelMesh(w, d, zLow, zHigh, thick) {
  const vertices = [
    0,0,zLow,       w,0,zLow,       w,d,zHigh,       0,d,zHigh,
    0,0,zLow+thick, w,0,zLow+thick, w,d,zHigh+thick, 0,d,zHigh+thick,
  ];
  const indices = [
    0,2,1, 0,3,2, 4,5,6, 4,6,7,
    0,1,5, 0,5,4, 2,3,7, 2,7,6,
    0,4,7, 0,7,3, 1,2,6, 1,6,5,
  ];
  return { vertices, indices };
}

function featureAsset(type, customHomes = []) {
  const spec = moduleSpec(type, customHomes);
  const w = spec.w * FT, d = spec.d * FT, h = spec.h * FT;
  const parts = [];
  if (spec.shape === "custom_home" && spec.customHome) {
    let topZ = 0;
    spec.customHome.walls.forEach((wl, idx) => {
      topZ = Math.max(topZ, wl.z1);
      const color=wl.interior ? "#e5dccb" : "#d4a97a";
      const {x0,y0,z0,x1,y1,z1,opening:a}=wl;
      if (!a) {
        parts.push({id:`wood_wall_${idx}`, color, mesh:boxMesh(x0,y0,z0,x1,y1,z1)});
        return;
      }
      const start=a.horizontal?x0:y0, end=a.horizontal?x1:y1;
      const left=(start+end-a.width)/2, right=left+a.width;
      const bottom=z0+a.sill, top=bottom+a.height;
      function insert(id,lo,hi,base,cap,paint=color,inset=0) {
        const mesh=a.horizontal ? boxMesh(lo,y0+inset,base,hi,y1-inset,cap)
          : boxMesh(x0+inset,lo,base,x1-inset,hi,cap);
        parts.push({id:`${id}_${idx}`,color:paint,mesh});
      }
      insert("wall_left",start,left,z0,z1);
      insert("wall_right",right,end,z0,z1);
      insert("header",left,right,top,z1);
      if(a.sill) insert("sill",left,right,z0,bottom);
      const glass=a.kind==="window";
      insert(glass?"window_glass":"door",left,right,bottom,top,glass?"#83b9d9":"#855438",
        (a.horizontal?y1-y0:x1-x0)*(glass ? .44 : .31));
    });
    parts.push({ id: "slab", color: "#9da4ab", mesh: boxMesh(-150, -150, -120, w + 150, d + 150, 0) });
    const ovh = 380;
    const roof=spec.customHome.roof;
    const pitch=roof ? (roof.style==="flat"?0:roof.pitch/12) : 3/12;
    function panel(name,y0,y1,low,high) {
      const mesh=tiltedPanelMesh(w+2*ovh,y1-y0,low,high,140);
      mesh.vertices=mesh.vertices.map((v,i)=>v+[-ovh,y0,0][i%3]);
      parts.push({id:name,color:"#4d5c6e",mesh});
    }
    // Close the triangular roof ends with a solid attic over the wall envelope.
    function attic(y0,y1,low,high) {
      if(!pitch) return;
      const mesh=boxMesh(0,y0,topZ,w,y1,topZ);
      for(const i of [14,17,20,23]) mesh.vertices[i]=i<20 ? low : high;
      parts.push({id:`attic_${y0}`,color:"#d4a97a",mesh});
    }
    if(roof?.style==="gable") {
      const ridge=topZ+d*pitch/2;
      attic(0,d/2,topZ,ridge);
      attic(d/2,d,ridge,topZ);
      panel("roof_south",-ovh,d/2,topZ-ovh*pitch,ridge);
      panel("roof_north",d/2,d+ovh,ridge,topZ-ovh*pitch);
    } else {
      attic(0,d,topZ,topZ+d*pitch);
      panel("roof_cap",-ovh,d+ovh,topZ-ovh*pitch,topZ+(d+ovh)*pitch);
    }
  } else if (spec.shape === "tree") {
    const rTrunk = Math.min(w, d) * 0.085;
    parts.push({ id: "trunk_base", color: "#5c3f28", mesh: prismMesh(w/2, d/2, rTrunk * 1.45, rTrunk * 1.45, 0, h * 0.12, 8) });
    parts.push({ id: "trunk", color: "#6d4c33", mesh: prismMesh(w/2, d/2, rTrunk, rTrunk, h * 0.10, h * 0.48, 8) });
    parts.push({ id: "canopy_low",  color: "#3a732d", mesh: prismMesh(w/2, d/2, w * 0.46, d * 0.46, h * 0.36, h * 0.64, 12) });
    parts.push({ id: "canopy_mid",  color: "#4a8b3a", mesh: prismMesh(w * 0.53, d * 0.48, w * 0.39, d * 0.39, h * 0.56, h * 0.84, 12) });
    parts.push({ id: "canopy_top",  color: "#64ab4f", mesh: prismMesh(w * 0.48, d * 0.52, w * 0.25, d * 0.25, h * 0.78, h, 10) });
  } else if (spec.shape === "bath") {
    parts.push({ id: "slab", color: "#9da4ab", mesh: boxMesh(-100, -100, 0, w + 100, d + 100, 140) });
    parts.push({ id: "wood_walls", color: spec.color3d, mesh: boxMesh(0, 0, 140, w, d, h * 0.78) });
    parts.push({ id: "glazing_clerestory", color: "#bce4f7", mesh: boxMesh(w * 0.12, -30, h * 0.62, w * 0.88, 50, h * 0.74) });
    parts.push({ id: "wood_door", color: "#6d4524", mesh: boxMesh(w * 0.40, -35, 140, w * 0.62, 50, h * 0.62) });
    parts.push({ id: "roof", color: spec.roofColor, mesh: tiltedPanelMesh(w + 420, d + 420, h * 0.76, h * 0.96, 130) });
    parts.push({ id: "solar_thermal", color: "#2b568a", mesh: tiltedPanelMesh(w * 0.65, d * 0.45, h * 0.90, h * 1.04, 70) });
  } else if (spec.shape === "battery") {
    parts.push({ id: "pad", color: "#9da4ab", mesh: boxMesh(0, 0, 0, w, d, 140) });
    parts.push({ id: "frame_housing", color: "#dde2e8", mesh: boxMesh(w * 0.08, d * 0.22, 140, w * 0.46, d * 0.78, h * 0.86) });
    parts.push({ id: "frame_inverter", color: "#d4b05d", mesh: boxMesh(w * 0.54, d * 0.25, 140, w * 0.92, d * 0.75, h * 0.76) });
    parts.push({ id: "status_led", color: "#4ade80", mesh: boxMesh(w * 0.14, d * 0.19, h * 0.62, w * 0.40, d * 0.23, h * 0.68) });
    parts.push({ id: "steel_conduit", color: "#64748b", mesh: boxMesh(w * 0.46, d * 0.46, h * 0.42, w * 0.54, d * 0.54, h * 0.54) });
    parts.push({ id: "roof_hood", color: spec.roofColor, mesh: boxMesh(0, d * 0.14, h * 0.86, w, d * 0.86, h) });
  } else if (spec.shape === "hvac") {
    parts.push({ id: "pad", color: "#9da4ab", mesh: boxMesh(0, 0, 0, w, d, 120) });
    parts.push({ id: "steel_body", color: spec.color3d, mesh: boxMesh(w * 0.08, d * 0.12, 120, w * 0.92, d * 0.88, h * 0.94) });
    parts.push({ id: "fan_grille", color: "#2d3748", mesh: prismMesh(w * 0.46, d * 0.10, w * 0.24, w * 0.24, h * 0.24, h * 0.78, 12) });
    parts.push({ id: "steel_pipe", color: "#b87333", mesh: boxMesh(w * 0.86, d * 0.42, 120, w * 0.96, d * 0.56, h * 0.55) });
  } else if (spec.shape === "digester") {
    parts.push({ id: "pad", color: "#9da4ab", mesh: prismMesh(w/2, d/2, w * 0.49, d * 0.49, 0, h * 0.08, 16) });
    parts.push({ id: "tank", color: spec.color3d, mesh: prismMesh(w/2, d/2, w * 0.44, d * 0.44, h * 0.08, h * 0.62, 16) });
    parts.push({ id: "dome_bell", color: spec.roofColor, mesh: prismMesh(w/2, d/2, w * 0.38, d * 0.38, h * 0.62, h * 0.96, 16) });
    parts.push({ id: "steel_hopper", color: "#6c7a89", mesh: boxMesh(w * 0.82, d * 0.40, h * 0.10, w, d * 0.60, h * 0.58) });
    parts.push({ id: "steel_pipe", color: "#d4af37", mesh: boxMesh(w * 0.46, d * 0.46, h * 0.94, w * 0.54, d * 0.88, h * 1.04) });
  } else if (spec.shape === "water_tech") {
    parts.push({ id: "pad", color: "#9da4ab", mesh: boxMesh(0, 0, 0, w, d, 140) });
    parts.push({ id: "steel_vessel_1", color: "#b8c4ce", mesh: prismMesh(w * 0.30, d * 0.50, w * 0.15, d * 0.15, 140, h * 0.88, 12) });
    parts.push({ id: "steel_vessel_2", color: "#b8c4ce", mesh: prismMesh(w * 0.60, d * 0.50, w * 0.15, d * 0.15, 140, h * 0.88, 12) });
    parts.push({ id: "pressure_tank", color: "#3b82a6", mesh: prismMesh(w * 0.84, d * 0.50, w * 0.12, d * 0.12, 140, h * 0.72, 12) });
    parts.push({ id: "steel_pipe_top", color: "#4b7c9b", mesh: boxMesh(w * 0.24, d * 0.46, h * 0.88, w * 0.86, d * 0.54, h * 0.96) });
  } else if (spec.shape === "pond") {
    parts.push({ id: "stone_rim", color: "#8c897e", mesh: prismMesh(w/2, d/2, w * 0.50, d * 0.50, 0, h * 0.75, 16) });
    parts.push({ id: "water_surface", color: "#38a3d1", mesh: prismMesh(w/2, d/2, w * 0.43, d * 0.43, h * 0.15, h * 0.82, 16) });
    parts.push({ id: "lily_1", color: "#4d913c", mesh: prismMesh(w * 0.34, d * 0.42, w * 0.08, d * 0.08, h * 0.82, h * 0.94, 8) });
    parts.push({ id: "lily_2", color: "#5ba348", mesh: prismMesh(w * 0.66, d * 0.60, w * 0.07, d * 0.07, h * 0.82, h * 0.96, 8) });
  } else if (spec.shape === "deck") {
    const deckZ = Math.max(240, h * 0.45);
    parts.push({ id: "deck_surface", color: spec.color3d, mesh: boxMesh(0, 0, deckZ - 140, w, d, deckZ) });
    const p = 110;
    for (const [px, py] of [[p, p], [w - p, p], [p, d - p], [w - p, d - p]]) {
      parts.push({ id: `post_${Math.round(px)}_${Math.round(py)}`, color: spec.roofColor, mesh: boxMesh(px - p/2, py - p/2, 0, px + p/2, py + p/2, deckZ + 900) });
    }
    parts.push({ id: "wood_rail_n", color: spec.roofColor, mesh: boxMesh(0, d - p, deckZ + 820, w, d, deckZ + 900) });
    parts.push({ id: "wood_rail_w", color: spec.roofColor, mesh: boxMesh(0, 0, deckZ + 820, p, d, deckZ + 900) });
    parts.push({ id: "wood_rail_e", color: spec.roofColor, mesh: boxMesh(w - p, 0, deckZ + 820, w, d, deckZ + 900) });
  } else if (spec.shape === "garden") {
    parts.push({ id: "wood_planter", color: "#8c6542", mesh: boxMesh(0, 0, 0, w, d, Math.max(260, h * 0.28)) });
    parts.push({ id: "foliage_low", color: "#4d8a39", mesh: boxMesh(w * 0.06, d * 0.08, Math.max(260, h * 0.28), w * 0.94, d * 0.92, h * 0.66) });
    parts.push({ id: "foliage_top", color: "#68ab4d", mesh: boxMesh(w * 0.14, d * 0.16, h * 0.64, w * 0.86, d * 0.84, h) });
  } else if (spec.shape === "cistern") {
    // Detailed rainwater cistern: concrete pad, ribbed tank, domed cap, hatch & valve manifold
    parts.push({ id: "pad", color: "#9da4ab", mesh: prismMesh(w/2, d/2, w * 0.5, d * 0.5, 0, h * 0.06, 16) });
    parts.push({ id: "tank", color: spec.color3d, mesh: prismMesh(w/2, d/2, w * 0.44, d * 0.44, h * 0.06, h * 0.86, 16) });
    parts.push({ id: "rib_low", color: "#3d7a9c", mesh: prismMesh(w/2, d/2, w * 0.46, d * 0.46, h * 0.30, h * 0.35, 16) });
    parts.push({ id: "rib_high", color: "#3d7a9c", mesh: prismMesh(w/2, d/2, w * 0.46, d * 0.46, h * 0.60, h * 0.65, 16) });
    parts.push({ id: "lid", color: spec.roofColor, mesh: prismMesh(w/2, d/2, w * 0.45, d * 0.45, h * 0.86, h * 0.94, 16) });
    parts.push({ id: "hatch", color: "#2d5770", mesh: prismMesh(w * 0.62, d * 0.5, w * 0.11, d * 0.11, h * 0.94, h, 10) });
    parts.push({ id: "valve_steel", color: "#5e6a75", mesh: boxMesh(w * 0.88, d * 0.44, h * 0.08, w * 0.98, d * 0.56, h * 0.28) });
  } else if (spec.shape === "greenhouse") {
    // OSE campus greenhouse: timber kneewalls, raised soil beds, glazing envelope & ridge beam
    const kw = h * 0.28;
    parts.push({ id: "kneewall_n", color: "#8a6744", mesh: boxMesh(0, d - 140, 0, w, d, kw) });
    parts.push({ id: "kneewall_s", color: "#8a6744", mesh: boxMesh(0, 0, 0, w, 140, kw) });
    parts.push({ id: "kneewall_w", color: "#8a6744", mesh: boxMesh(0, 0, 0, 140, d, kw) });
    parts.push({ id: "kneewall_e", color: "#8a6744", mesh: boxMesh(w - 140, 0, 0, w, d, kw) });
    parts.push({ id: "bed_1", color: "#5d9941", mesh: boxMesh(w * 0.10, d * 0.14, 0, w * 0.90, d * 0.40, kw * 0.85) });
    parts.push({ id: "bed_2", color: "#538c39", mesh: boxMesh(w * 0.10, d * 0.60, 0, w * 0.90, d * 0.86, kw * 0.85) });
    parts.push({ id: "glazing_walls", color: "#9fd8f0", mesh: boxMesh(60, 60, kw, w - 60, d - 60, h * 0.78) });
    parts.push({ id: "glazing_roof_s", color: "#b6e6fa", mesh: tiltedPanelMesh(w, d * 0.52, h * 0.76, h * 0.98, 60) });
    parts.push({ id: "ridge_frame", color: "#d6dce2", mesh: boxMesh(0, d * 0.48, h * 0.94, w, d * 0.52, h) });
  } else if (spec.shape === "kitchen") {
    // Detailed production / campus kitchen: slab, timber walls, windows, sloped roof & vent hood
    parts.push({ id: "slab", color: "#9da4ab", mesh: boxMesh(-120, -120, 0, w + 120, d + 120, 150) });
    parts.push({ id: "walls", color: spec.color3d, mesh: boxMesh(0, 0, 150, w, d, h * 0.80) });
    parts.push({ id: "glazing_front", color: "#8ecae6", mesh: boxMesh(w * 0.14, -40, h * 0.34, w * 0.44, 60, h * 0.64) });
    parts.push({ id: "door", color: "#6d4524", mesh: boxMesh(w * 0.56, -40, 150, w * 0.74, 60, h * 0.68) });
    parts.push({ id: "roof", color: spec.roofColor, mesh: tiltedPanelMesh(w + 500, d + 500, h * 0.78, h * 0.98, 140) });
    parts.push({ id: "exhaust_hood", color: "#b8c2cc", mesh: boxMesh(w * 0.68, d * 0.62, h * 0.88, w * 0.84, d * 0.78, h * 1.14) });
  } else if (spec.shape === "round") {
    parts.push({ id: "tank", color: spec.color3d, mesh: prismMesh(w/2, d/2, w * 0.48, d * 0.48, 0, h * 0.9, 12) });
    parts.push({ id: "lid", color: spec.roofColor, mesh: prismMesh(w/2, d/2, w * 0.5, d * 0.5, h * 0.9, h, 12) });
  } else if (spec.shape === "canopy") {
    const p = Math.min(w, d) * 0.07;
    parts.push({ id: "deck_walk", color: "#c9c3b4", mesh: boxMesh(0, 0, 0, w, d, 110) });
    parts.push({ id: "post_sw", color: spec.color3d, mesh: boxMesh(p, p, 110, p * 2, p * 2, h * 0.88) });
    parts.push({ id: "post_se", color: spec.color3d, mesh: boxMesh(w - p * 2, p, 110, w - p, p * 2, h * 0.88) });
    parts.push({ id: "post_nw", color: spec.color3d, mesh: boxMesh(p, d - p * 2, 110, p * 2, d - p, h * 0.88) });
    parts.push({ id: "post_ne", color: spec.color3d, mesh: boxMesh(w - p * 2, d - p * 2, 110, w - p, d - p, h * 0.88) });
    parts.push({ id: "wood_beam_s", color: spec.color3d, mesh: boxMesh(0, p, h * 0.84, w, p * 2, h * 0.90) });
    parts.push({ id: "wood_beam_n", color: spec.color3d, mesh: boxMesh(0, d - p * 2, h * 0.84, w, d - p, h * 0.90) });
    parts.push({ id: "glazing_canopy", color: spec.roofColor, mesh: boxMesh(-120, -120, h * 0.90, w + 120, d + 120, h) });
  } else if (spec.shape === "solar") {
    // Detailed ground-mount PV rack: steel piers, cross-rail frame & high-sheen PV array
    const pier = Math.min(w, d) * 0.05;
    for (const px of [w * 0.16, w * 0.5, w * 0.84]) {
      parts.push({ id: `steel_pier_s_${Math.round(px)}`, color: "#7a8694", mesh: boxMesh(px - pier, d * 0.18, 0, px + pier, d * 0.18 + pier * 2, h * 0.42) });
      parts.push({ id: `steel_pier_n_${Math.round(px)}`, color: "#7a8694", mesh: boxMesh(px - pier, d * 0.74, 0, px + pier, d * 0.74 + pier * 2, h * 0.78) });
    }
    parts.push({ id: "steel_rail_frame", color: "#9ba6b2", mesh: boxMesh(w * 0.06, d * 0.22, h * 0.36, w * 0.94, d * 0.78, h * 0.44) });
    parts.push({ id: "solar_panel", color: spec.roofColor, mesh: tiltedPanelMesh(w, d, h * 0.38, h * 0.94, h * 0.08) });
  } else {
    parts.push({ id: "body", color: spec.color3d, mesh: boxMesh(0, 0, 0, w, d, h * 0.88) });
    parts.push({ id: "cap", color: spec.roofColor, mesh: boxMesh(-w * 0.03, -d * 0.03, h * 0.88, w * 1.03, d * 1.03, h) });
  }
  return { id: `vcs_mod_${type}`, source_id: `vcs_mod_${type}`, domain: "village", title: spec.name, bounds: [0, 0, 0, w, d, h], parts };
}

export function viewProject(p,asset) {
  const assets = [asset];
  const instances = p.instances.map(i=>{
    const r=i.rotation*Math.PI/180,c=Math.cos(r),s=Math.sin(r),w=asset.bounds[3],d=asset.bounds[4];
    return {id:i.id,asset_id:asset.id,position:[i.x*FT-c*w/2+s*d/2,i.y*FT-s*w/2-c*d/2,0],rotation:[0,0,i.rotation]};
  });
  const seen = new Set();
  const customHomes = p.customHomes || [];
  for (const f of (p.features || [])) {
    const spec = moduleSpec(f.type, customHomes);
    if (!spec) continue;
    const aid = `vcs_mod_${f.type}`;
    if (!seen.has(aid)) { seen.add(aid); assets.push(featureAsset(f.type, customHomes)); }
    const r = f.rotation * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
    const w = spec.w * FT, d = spec.d * FT;
    instances.push({ id: f.id, asset_id: aid, position: [f.x*FT - c*w/2 + s*d/2, f.y*FT - s*w/2 - c*d/2, 0], rotation: [0, 0, f.rotation] });
  }
  // Render infrastructure paths as thin 3D ground strips
  for (const seg of (p.paths || [])) {
    const pt = PATH_TYPES[seg.kind] || PATH_TYPES.walkway;
    const dx = (seg.x2 - seg.x1) * FT, dy = (seg.y2 - seg.y1) * FT;
    const len = Math.hypot(dx, dy);
    if (len < 10) continue;
    const width = seg.kind === "walkway" ? 4 * FT : 1.2 * FT;
    const zTop = seg.kind === "walkway" ? 60 : (seg.kind === "power" ? 54 : 48);
    const aid = `vcs_path_${seg.id}`;
    const angDeg = Math.atan2(dy, dx) * 180 / Math.PI;
    assets.push({
      id: aid, source_id: aid, domain: "village", title: pt.label,
      bounds: [0, -width / 2, 0, len, width / 2, zTop],
      parts: [{ id: "strip", color: pt.color, mesh: boxMesh(0, -width / 2, 0, len, width / 2, zTop) }],
    });
    instances.push({ id: seg.id, asset_id: aid, position: [seg.x1 * FT, seg.y1 * FT, 0], rotation: [0, 0, angDeg] });
  }
  return { assets, instances };
}

// Conceptual campus resource & systems balance computed from placed cabins & modules.
export function villageSystems(p) {
  const feats = p.features || [];
  const count = t => feats.filter(f => f.type === t).length;
  const customHomesPlaced = feats.filter(f => typeof f.type === "string" && f.type.startsWith("custom:")).length;
  const cabins = p.instances.length;
  const dwellings = cabins + customHomesPlaced;
  const pvCount = count("pv") + count("ichl_pv_array");
  const powerWallCount = count("power_wall") + count("ichl_inv_battery");
  const cisternCount = count("water_storage");
  const purificationCount = count("water_purification");
  const biodigesterCount = count("biodigester");
  const kitchenCount = count("kitchen") + count("production_kitchen");
  const bathCount = count("bath_shower");
  const growTypes = ["grow_box", "grow_column", "living_wall", "tree_module"];
  const growingSqFt = feats
    .filter(f => growTypes.includes(f.type))
    .reduce((s, f) => s + (VILLAGE_MODULES[f.type].w * VILLAGE_MODULES[f.type].d), 0);
  return {
    cabins,
    customHomesPlaced,
    residentsMin: dwellings * 2,
    residentsMax: dwellings * 4,
    pvCount,
    pvKw: Math.round(pvCount * 3.2 * 10) / 10,
    estLoadKw: Math.round(dwellings * 1.5 * 10) / 10,
    powerWallCount,
    storageKwh: Math.round(powerWallCount * 13.5 * 10) / 10,
    cisternCount,
    waterGal: cisternCount * 2500,
    purificationCount,
    biodigesterCount,
    kitchenCount,
    bathCount,
    growingSqFt,
  };
}

// Export the assembled 3D village (cabins + VCS modules + imported Iconic CAD homes + paths)
// as a standard Wavefront .OBJ file in meters (mm / 1000).
export function exportVillageObj(p, asset) {
  const scene = viewProject(p, asset);
  const byId = new Map(scene.assets.map(a => [a.id, a]));
  const safeName = String(p.name || "Village").replace(/[\r\n]+/g, " ").trim();
  const lines = [
    `# Iconic Tutor Village 3D Export — ${safeName}`,
    `# Units: meters (Z-up) · ${scene.instances.length} objects`,
  ];
  let vOffset = 1;
  for (const inst of scene.instances) {
    const a = byId.get(inst.asset_id);
    if (!a || !Array.isArray(a.parts)) continue;
    lines.push(`o ${inst.id.replace(/\s+/g, "_")}`);
    const rad = (inst.rotation[2] || 0) * Math.PI / 180;
    const c = Math.cos(rad), s = Math.sin(rad);
    const [tx, ty, tz] = inst.position;
    for (const part of a.parts) {
      const verts = part.mesh?.vertices || [];
      const idxs = part.mesh?.indices || [];
      for (let i = 0; i + 2 < verts.length; i += 3) {
        const vx = verts[i], vy = verts[i + 1], vz = verts[i + 2];
        const wx = (tx + c * vx - s * vy) / 1000;
        const wy = (ty + s * vx + c * vy) / 1000;
        const wz = (tz + vz) / 1000;
        lines.push(`v ${wx.toFixed(4)} ${wy.toFixed(4)} ${wz.toFixed(4)}`);
      }
      for (let i = 0; i + 2 < idxs.length; i += 3) {
        lines.push(`f ${idxs[i] + vOffset} ${idxs[i + 1] + vOffset} ${idxs[i + 2] + vOffset}`);
      }
      vOffset += Math.floor(verts.length / 3);
    }
  }
  return lines.join("\n") + "\n";
}
export function tutorAnswer(text,p,asset) {
  const q=text.toLowerCase(), report=review(p,asset);
  let palette=null;
  if (/\b(show|open|call|switch|need|palette)\b/.test(q)) {
    palette=/ichl|301|registry/.test(q)?"ichl":/\bvcs\b|assembly icons/.test(q)?"vcs":/\b(all|every|village)\b|construction set/.test(q)?"all":/water|waste|bath|septic|plumb/.test(q)?"water":/energy|solar|power|electri/.test(q)?"energy":/hvac|heat|ventilat|cooling/.test(q)?"climate":/site|foundation|grading/.test(q)?"site":/framing|structur|truss/.test(q)?"framing":/roof|envelope|insulat|window/.test(q)?"envelope":/interior|finish|cabinet/.test(q)?"interiors":/tool|jig|workflow|process/.test(q)?"tools":/landscap|garden|grow|tree/.test(q)?"landscape":/hous|build|cabin|kitchen|hallway/.test(q)?"housing":null;
  }
  if (palette) return {palette,reply:`Here is ${SETS[palette].toLowerCase()}. Click any colored icon in the palette to place it on the site plan alongside your two-story cabins. Grey icons are wiki references awaiting models. Your ${report.count} cabin placements are retained.`};
  if (/connect|network|utility line/.test(q)) {
    const net=campusNetworks(p,asset);
    const targets=[["walkway","kitchen"],["water","cistern"],["power","PV array"]];
    const kind=targets.find(([k])=>q.includes(k)) || targets.find(([k])=>net[k].length<net.homes);
    if(!net.homes) return {reply:"Place a cabin or imported house first, then connect it to shared resources."};
    if(!kind) return {reply:"Every home has a walkway to a kitchen, water line to a cistern and power line to an array. Now compare supply with demand under Test a scenario."};
    const [key,source]=kind;
    const first=p.instances.findIndex(i=>!net[key].includes(i.id));
    const home=first>=0 ? `cabin ${first+1}` : "an unconnected imported home";
    const tip=net[key].length<net.homes ? `Choose Draw ${key}. Click inside a ${source}, then inside ${home}. To extend a route, branch from a matching line.` : "All homes are linked for this service.";
    return {reply:`${net[key].length} of ${net.homes} homes have a ${key} connection. ${tip}`};
  }
  if (/scenario|shortage|drought|winter|outage/.test(q)) {
    const m=simulateCampus(p,asset);
    const a={...SCENARIO_DEFAULTS,...p.scenario};
    if(p.challenge==="winter" && /winter/.test(q)){
      const next=winterGoals(p,asset).find(g=>!g.done);
      return {reply:next ? next.label+". "+next.hint : "Both utilities cover all 24 residents through day 90."};
    }
    const constraints=[
      [m.energy,"energy",m.network.power.length<m.homes?"link each home to a PV array with Draw power":"connect another unshaded array to the affected network"],
      [m.water,"water",m.network.water.length<m.homes?"link each home to a cistern with Draw water":"connect another cistern to the affected network"],
      [m.produce,"produce","try a growing module"]
    ];
    const first=constraints.filter(([r])=>r.firstShortDay).sort(([a],[b])=>a.firstShortDay-b.firstShortDay)[0];
    const tip=first ? `The first projected shortage is ${first[1]} on day ${first[0].firstShortDay}. As an experiment, ${first[2]} and see how the result changes.` : "Daily balances cover demand. Try taking an array offline.";
    return {reply:`Your current scenario checks each local utility network for ${a.people} people over ${a.days} days. ${tip} Open Test a scenario for assumptions.`};
  }
  if (/check|review|overlap|clearance/.test(q)) return {reply:`You have ${report.count}/12 cabins, ${report.outside.length} outside the site, ${report.overlaps.length} overlapping pairs and ${report.close.length} pairs below your ${p.gap} ft planning clearance. ${report.outside.length||report.overlaps.length||report.close.length?"Select and move the flagged cabins, or adjust the site and arrangement.":"Next, check the front/porch markers and describe sheltered routes to shared bathrooms and kitchens."}`};
  if (/dimension|size|spec|stor|height/.test(q)) return {reply:`Each icon uses the supplied two-story 13×13 cabin CAD, including the porch and roof: ${(asset.bounds[3]/FT).toFixed(2)} × ${(asset.bounds[4]/FT).toFixed(2)} ft overall, ${(asset.bounds[5]/FT).toFixed(2)} ft high. The wiki describes nominal 12×12 modules; this specific model has a larger envelope. The cabin geometry is fixed in this lesson; positions, orientations and site dimensions are editable.`};
  if (/bath|kitchen|access|path|stair|shelter/.test(q)) return {reply:"The requirements call for weather-sheltered access to bathrooms and kitchens, with daylight in hallways. You can place Kitchen, Production Kitchen, Bath / Shower, and Hallway modules directly from the palette to test shared-space layouts, and capture sheltered routes and stair notes in Shared-space plan."};
  if (/courtyard|row|arrang|place|twelve|12/.test(q)) return {reply:`Use “Courtyard · 12” to face the cabins toward a shared center, or “Rows · 12” for parallel rows. You currently have ${report.count}/12. The arrangement buttons replace the current positions in one undoable step. Then drag a cabin and use Rotate to refine its entrance direction.`};
  if (/sun|north|slope|terrain|tree/.test(q)) return {reply:"North is up on the plan. Record the real entrance, sun, slope and trees in Site observations. This study uses a flat planning boundary; it has no surveyed terrain or solar analysis. Leave space for daylight and existing vegetation, then adjust each cabin’s porch orientation."};
  return {reply:`${STEPS[p.step].text} Your project currently contains ${report.count}/12 cabins. You can ask “show water icons”, “show energy icons”, “show all icons”, “cabin dimensions” or “check my layout”.`};
}

// Check if any placed solar PV array sits inside the northern shadow cast by a 2-story cabin
// (in village-core, envelope() returns { x, y, w, d } where Y increases northward).
export function pvShadedByCabins(p, asset) {
  const feats = p.features || [];
  const pvs = feats.filter(f => f.type === "pv" || f.type === "ichl_pv_array");
  const shaded = [];
  for (const pv of pvs) {
    const pb = featureEnvelope(pv, p.customHomes || []);
    if (!pb) continue;
    const pbMaxX = pb.x + pb.w;
    for (const cab of p.instances) {
      const cb = envelope(cab, asset);
      const cbMaxX = cb.x + cb.w, cbMaxY = cb.y + cb.d;
      const xOverlap = pbMaxX > cb.x - 2 && pb.x < cbMaxX + 2;
      // Two-story cabin (~20 ft tall) casts a ~22 ft shadow to its north (+Y)
      const inShadowBand = pb.y >= cbMaxY - 2 && pb.y <= cbMaxY + 22;
      if (xOverlap && inShadowBand) {
        shaded.push({ pvId: pv.id, cabinId: cab.id });
        break;
      }
    }
  }
  return shaded;
}

// Edges connect at endpoints or T-junctions. A simple crossing isn't a junction.
// Tolerances are in plan feet, allowing a half-grid-step placement error.
export function campusNetworks(p, asset) {
  const homes = [
    ...p.instances.map(i => ({id:i.id, box:envelope(i, asset)})),
    ...(p.features || []).filter(f => f.type.startsWith("custom:"))
      .map(f => ({id:f.id, box:featureEnvelope(f, p.customHomes)})),
  ];
  const sources = {walkway:["production_kitchen","kitchen"], power:["pv","ichl_pv_array"], water:["water_storage"]};
  const ends = s => [[s.x1,s.y1],[s.x2,s.y2]];
  const touches = (s,b) => ends(s).some(([x,y]) =>
    x >= b.x-.5 && x <= b.x+b.w+.5 && y >= b.y-.5 && y <= b.y+b.d+.5);
  function meets(a,b) {
    const dx=b.x2-b.x1, dy=b.y2-b.y1;
    return ends(a).some(([x,y]) => {
      const t=Math.max(0,Math.min(1,((x-b.x1)*dx+(y-b.y1)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(x-b.x1-t*dx,y-b.y1-t*dy)<=.5;
    });
  }
  const result = {homes:homes.length,groups:{}};
  for(const [kind,types] of Object.entries(sources)) {
    const equipment=(p.features||[]).filter(f=>types.includes(f.type) ||
      (kind==="power" && ["power_wall","ichl_inv_battery"].includes(f.type)));
    const sites=[...homes,...equipment.map(f=>({id:f.id,box:featureEnvelope(f),type:f.type}))];
    const lines=(p.paths||[]).filter(s=>s.kind===kind && Math.hypot(s.x1-s.x2,s.y1-s.y2)>=.5 &&
      ends(s).every(([x,y])=>x>=0 && y>=0 && x<=p.site.width && y<=p.site.depth));
    // A building is one junction, even when its lines terminate on opposite walls.
    const parent=new Map([...sites,...lines].map(node=>[node,node]));
    function root(n) {
      while(parent.get(n)!==n) n=parent.get(n);
      return n;
    }
    lines.forEach((line,i)=>{
      for(const site of sites) if(touches(line,site.box)) parent.set(root(site),root(line));
      for(let j=0;j<i;j++) if(meets(line,lines[j])||meets(lines[j],line)) parent.set(root(lines[j]),root(line));
    });
    const groups=new Map();
    for(const site of sites){
      const key=root(site);
      if(!groups.has(key)) groups.set(key,{homes:[],sources:[],storage:[]});
      const group=groups.get(key);
      if(!site.type) group.homes.push(site);
      else if(types.includes(site.type)) group.sources.push(site.id);
      else group.storage.push(site.id);
    }
    result.groups[kind]=[...groups.values()].filter(g=>g.homes.length);
    result[kind]=result.groups[kind].filter(g=>g.sources.length).flatMap(g=>g.homes.map(h=>h.id));
  }
  return result;
}

// Each field is [label, initial value, minimum, maximum, input step].
// All prices, yields and usage rates are illustrative classroom assumptions.
export const SCENARIO_FIELDS = {
  people:["Residents",24,1,500,1],
  days:["Days",30,1,365,1],
  sun:["Peak sun hours/day",4,0,24,.1],
  demand:["kWh/person/day",3,0,100,.1],
  rain:["Rain, inches/30 days",3,0,100,.1],
  water:["Gallons/person/day",15,0,500,.1],
  reserve:["Starting fill, %",100,0,100,1],
  offline:["PV arrays offline",0,0,60,1],
  yield:["Produce, lb/ft²/year",1,0,50,.1],
  food:["Produce, lb/person/day",.5,0,10,.1],
  buildCost:["$/dwelling",35000,0,10000000,1],
  moduleCost:["$/other module",1000,0,1000000,1],
  hours:["Labor hours/dwelling",240,0,100000,1],
  installHours:["Labor hours/module",8,0,10000,.1],
  routeHours:["Labor hours/ft of route",.1,0,100,.1],
  crew:["Builders",4,1,500,1],
  expenses:["Operating $/day",100,0,1000000,1],
  income:["Sales $/day",50,0,1000000,1],
};
export const SCENARIO_DEFAULTS = Object.fromEntries(Object.entries(SCENARIO_FIELDS).map(([k,v])=>[k,v[1]]));
export function simulateCampus(p,asset) {
  const a={...SCENARIO_DEFAULTS,...p.scenario};
  const s=villageSystems(p), homes=s.cabins+s.customHomesPlaced;
  const network=campusNetworks(p,asset);
  const shadow=new Set(pvShadedByCabins(p,asset).map(i=>i.pvId));
  const linkedPV=new Set(network.groups.power.flatMap(g=>g.sources));
  const online=new Set((p.features||[]).filter(f=>linkedPV.has(f.id) && !shadow.has(f.id))
    .slice(a.offline).map(f=>f.id));
  const catchment=network.groups.water.filter(g=>g.sources.length).reduce((total,g)=>
    total+g.homes.reduce((sum,h)=>sum+h.box.w*h.box.d,0),0);
  function balance(supply, use, capacity) {
    const initial=capacity*a.reserve/100;
    const remaining=initial+(supply-use)*a.days;
    return {supply,use,remaining:Math.min(capacity,Math.max(0,remaining)),shortage:Math.max(0,-remaining),
      firstShortDay:remaining<0 ? Math.floor(initial/(use-supply))+1 : null};
  }
  // Independent service areas cannot offset each other's shortages.
  function distribute(kind,demand){
    const totals=balance(0,0,0);
    totals.service=[];
    const groups=network.groups[kind];
    if(!groups.length) return {...balance(0,demand*a.people,0),service:[]};
    for(const group of groups){
      const people=a.people*group.homes.length/homes;
      const area=group.homes.reduce((sum,h)=>sum+h.box.w*h.box.d,0);
      const resource=kind==="power" ?
        balance(group.sources.filter(id=>online.has(id)).length*3.2*a.sun*.8,people*demand,group.storage.length*13.5) :
        balance(group.sources.length ? area*a.rain/30*.623*.8 : 0,people*demand,group.sources.length*2500);
      for(const k of ["supply","use","remaining","shortage"]) totals[k]+=resource[k];
      if(resource.firstShortDay && (!totals.firstShortDay||resource.firstShortDay<totals.firstShortDay))
        totals.firstShortDay=resource.firstShortDay;
      totals.service.push({...resource,ids:group.homes.map(h=>h.id)});
    }
    return totals;
  }
  const garden=(p.features||[]).filter(f=>["grow_box","grow_column","living_wall"].includes(f.type))
    .reduce((sum,f)=>sum+VILLAGE_MODULES[f.type].w*VILLAGE_MODULES[f.type].d,0);
  // Repeated instances each use the saved CAD allowance. A home without
  // both numbers falls back to the scenario rate for both time and money.
  const estimates = (p.features||[]).filter(f=>f.type.startsWith('custom:'))
    .map(f=>moduleSpec(f.type,p.customHomes)?.customHome?.source?.buildEstimate)
    .filter(e=>e && Number.isFinite(e.usd) && e.usd>=0 && e.usd<=1e10 &&
      Number.isFinite(e.personHours) && e.personHours>=0 && e.personHours<=1e8);
  const standard = homes-estimates.length;
  const stages=[
    ["Dwellings",standard*a.hours + estimates.reduce((n,e)=>n+e.personHours,0)],
    ["Equipment",((p.features||[]).length-s.customHomesPlaced)*a.installHours],
    ["Routes",(p.paths||[]).reduce((sum,r)=>sum+Math.hypot(r.x1-r.x2,r.y1-r.y2),0)*a.routeHours],
  ].map(([name,hours])=>({name,hours,days:Math.ceil(hours/(a.crew*8))}));
  return {homes,shaded:shadow.size,online:online.size,catchment,garden,stages,
    energy:distribute("power",a.demand),
    water:distribute("water",a.water),
    produce:balance(garden*a.yield/365,a.people*a.food,0),
    cadEstimates:estimates.length,
    capital:standard*a.buildCost+estimates.reduce((n,e)=>n+e.usd,0)+((p.features||[]).length-s.customHomesPlaced)*a.moduleCost,
    buildDays:stages.reduce((sum,t)=>sum+t.days,0),cashFlow:a.days*(a.income-a.expenses),
    network};
}

const WINTER={people:24,days:90,sun:2,demand:2.5,rain:2,water:8,reserve:100,offline:1};

function winterCampus(asset){
  const p=freshProject(asset);
  p.challenge="winter";
  p.scenario={...WINTER};
  p.name="Winter utility challenge";
  p.site={width:240,depth:160};
  const line=(kind,x1,y1,x2,y2)=>p.paths.push({id:'path-'+(p.paths.length+1),kind,x1,y1,x2,y2});
  line("power",10,52,230,52);
  line("water",10,62,230,62);
  for(let i=0;i<12;i++){
    const x=30+(i%6)*36,y=i<6?88:136;
    p.instances.push({id:'cabin-'+(i+1),x,y,rotation:0});
    if(i!==11) line("power",x-3,y,x-3,52);
    if(i!==6) line("water",x+3,y,x+3,62);
  }
  for(let i=0;i<13;i++){
    const x=12+i*18;
    p.features.push({id:'feat-pv-'+i,type:"pv",x,y:14,rotation:0});
    if(i!==12) line("power",x,14,x,52);
  }
  for(let i=0;i<4;i++){
    const x=40+i*48;
    p.features.push({id:'feat-tank-'+i,type:"water_storage",x,y:36,rotation:0});
    if(i!==0) line("water",x,36,x,62);
  }
  p.features.push({id:"feat-battery",type:"power_wall",x:220,y:36,rotation:0});
  line("power",220,36,220,52);
  return validateProject(p,asset);
}

export function winterGoals(p,asset){
  const model=simulateCampus({...p,scenario:WINTER},asset);
  const report=review(p,asset);
  const goals=[{id:"housing",label:"12 clear cabins for 24 people",
    done:p.instances.length===12 && model.homes===12 && !report.outside.length && !report.overlaps.length &&
      !report.close.length && !report.featureOutside?.length && !report.featureOverlaps?.length,
    hint:"Restore 12 cabins with no other houses and clear all layout flags."}];
  for(const [kind,resource,label] of [["power",model.energy,"PV"],["water",model.water,"cistern"]]){
    const missing=p.instances.findIndex(i=>!model.network[kind].includes(i.id));
    const linked=new Set(model.network.groups[kind].flatMap(g=>g.sources));
    const types=kind==="power"?["pv","ichl_pv_array"]:["water_storage"];
    const spare=(p.features||[]).find(f=>types.includes(f.type)&&!linked.has(f.id));
    const target=missing>=0 ? "cabin "+(missing+1) : spare ? `the ${label} at ${spare.x} ft east, ${spare.y} ft north` : null;
    const tip=target ? `Choose Draw ${kind}. Click inside ${target}, then click the horizontal ${kind} line. Press Esc.` :
      `Check the group containing ${resource.service.find(g=>g.firstShortDay)?.ids[0]||"the first cabin"}. Add and connect another ${label} there.`;
    goals.push({id:kind,label:`${kind==="power"?"Power":"Water"} · ${model.network[kind].length}/12 linked`+
      (resource.firstShortDay ? `, short day ${resource.firstShortDay}`:" · 90 days covered"),
      done:resource.firstShortDay===null&&model.network[kind].length===12,hint:tip});
  }
  return goals;
}

// Live auto-checking village mission checklist (ticks off automatically as the user acts)
export function evaluateVillageMissions(p, asset) {
  const report = review(p, asset);
  const sys = villageSystems(p);
  const feats = p.features || [];
  const pvs = feats.filter(f => f.type === "pv" || f.type === "ichl_pv_array");
  const shadedPvs = pvShadedByCabins(p, asset);
  const hasWater = feats.some(f => f.type === "water_storage");
  const hasKitchen = feats.some(f => f.type === "kitchen" || f.type === "production_kitchen");
  const hasPath = campusNetworks(p,asset).walkway.length > 0;
  const hasGreen = feats.some(f => ["tree_module", "grow_box", "grow_column", "living_wall"].includes(f.type));
  return [
    {
      id: "cabins_in_site",
      label: "Place 12 cabins inside the site boundary",
      done: report.count === 12 && report.outside.length === 0,
      hint: "Click “Courtyard · 12” or “Rows · 12” below the plan, then drag any red cabins inside the boundary.",
      palette: "housing",
    },
    {
      id: "clean_spacing",
      label: "Zero overlaps, clearance & setback violations",
      done: report.count > 0 && report.overlaps.length === 0 && report.close.length === 0 && report.outside.length === 0 && !report.featureOutside?.length && !report.featureOverlaps?.length,
      hint: "Check Layout flags. Move red modules inside the setback and separate overlapping buildings.",
      palette: "housing",
    },
    {
      id: "pv_unshaded",
      label: "Place PV array outside cabin shadows",
      done: pvs.length > 0 && shadedPvs.length === 0,
      hint: pvs.length === 0
        ? "Open the Energy palette and place a Solar PV array in an open southern clearing."
        : "Move the shaded PV array south (away from the north side of cabins) and check the 3D Sun slider.",
      palette: "energy",
    },
    {
      id: "shared_infra",
      label: "Add a cistern and link a home to a kitchen",
      done: hasWater && hasKitchen && hasPath,
      hint: !hasWater ? "Open Water palette and place a Cistern." : !hasKitchen ? "Open Housing palette and place a Kitchen or Production Kitchen." : "Click “Draw walkway”, then click inside a home and inside a kitchen. Press Esc to finish.",
      palette: !hasWater ? "water" : "housing",
    },
    {
      id: "living_campus",
      label: "Pair a tree or growing module with water storage",
      done: hasGreen && sys.waterGal >= 2500,
      hint: "Open Landscape palette and place a Tree Module or Grow Box greenhouse, then click “3D village” to inspect!",
      palette: "landscape",
    },
  ];
}

// "Fix the Flawed Design" pre-loaded village challenges
export function buildVillageFlawChallenge(id, asset) {
  if(id==="winter")return winterCampus(asset);
  const seed = freshProject(asset);
  seed.site = { width: 150, depth: 130 };
  seed.gap = 8;
  const base = layout(seed, asset, "courtyard");
  base.features = [];
  base.paths = [];

  if (id === "shaded_pv") {
    base.name = "Challenge: Un-shade the PV Array";
    base.setback = 10;
    base.palette = "energy";
    // Place a PV array directly north of the first cabin (inside its shadow zone!)
    const c0 = base.instances[0];
    const cb = envelope(c0, asset);
    base.features.push({
      id: "feat-pv-flaw-1",
      type: "pv",
      x: Math.round(c0.x),
      y: Math.min(base.site.depth - 8, Math.round(cb.y + cb.d + 8)),
      rotation: 0,
    });
    base.features.push({ id: "feat-cistern-1", type: "water_storage", x: 22, y: 22, rotation: 0 });
    base.features.push({ id: "feat-kitchen-1", type: "production_kitchen", x: 124, y: 24, rotation: 0 });
    return validateProject(base, asset);
  }

  // Default: "setback_overlap"
  base.name = "Challenge: Fix Setback & Overlaps";
  base.setback = 15;
  base.palette = "housing";
  base.instances[0].x = 12;
  base.instances[1].x = base.instances[2].x + 4;
  base.instances[1].y = base.instances[2].y + 4;
  base.features.push({ id: "feat-pv-ok-1", type: "pv", x: 75, y: 18, rotation: 0 });
  return validateProject(base, asset);
}
