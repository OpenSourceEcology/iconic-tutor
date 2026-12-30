// Machine evidence stays separate from the practice motor's dimensions and exports.
import { accepted } from "./contribution-record.js";
import { loadCatalog, machineFrames, sources } from "./lesson-media.js";

const $ = (id) => document.getElementById(id);
const cad = new Map([
  ["Universal Axis", "Compare the long motor side with the practice plate. Which holes locate the motor?"],
  ["LifeTrac", "Inspect the hydraulic motor coupler or shaft assembly. Check the version before comparing it with a tractor photo."],
  ["Power Cube", "Look for the support frame in the source geometry."],
  ["CEB Press", "Compare the model with the press version in the build record."],
  ["D3D Pro", "Compare the printer frame and mounting points."],
]);
let started = false;

export function showMachineMedia(visible, download) {
  const panel = $("machine-media");
  panel.hidden = !visible;
  if (!visible || started) return;
  started = true;
  setup(panel, download).catch(() => {
    $("machine-status").textContent = "The machine directory is unavailable. Open the wiki gallery below.";
  });
}

async function setup(panel, download) {
  const data = await loadCatalog();
  if (!data) throw Error("Catalog unavailable");
  const entries = sources(data).filter((r) => r.machines?.length);
  if (!entries.length) throw Error("No machine sources");
  const family = $("machine-family"), source = $("machine-source");
  const params = new URLSearchParams(location.search);
  const selected = entries.find((row) => row.id === params.get("album"));
  const names = [...new Set(entries.flatMap((r) => r.machines))].sort();
  family.replaceChildren(...names.map((name) => new Option(name, name)));
  const wanted = params.get("machine");
  family.value = selected && !selected.machines.includes(wanted) ? selected.machines[0]
    : names.includes(wanted) ? wanted : names.includes("Universal Axis") ? "Universal Axis" : names[0];
  const note = $("machine-observation"), save = $("machine-save");
  const drafts = new Map();
  const draftKey = () => family.value + "/" + (current.id || current.src);
  let rows = [], current, turn = 0;

  function showSource() {
    current = rows[source.selectedIndex];
    const frame = $("machine-frame");
    frame.hidden = !current.src;
    if (current.src) {
      const img = frame.querySelector("img");
      frame.querySelector("a").href = current.src;
      img.src = current.src;
      img.alt = current.alt;
      frame.querySelector("figcaption").textContent = [current.title, current.credit].filter(Boolean).join(" · ");
    }
    const link = $("machine-open");
    link.href = current.source || current.url;
    link.textContent = current.src ? "View photo source ↗" : "Open " + current.title + " ↗";
    if (current.kind === "video") {
      const seconds = Math.floor(current.time_seconds);
      link.textContent = "Watch at " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") + " ↗";
    }
    const target = new URLSearchParams({machine: family.value});
    if (current.src) target.set("frame", current.src);
    else target.set("album", current.id);
    $("machine-contribute").href = "contribution.html?" + target;
    $("machine-question").textContent = current.machine_task || current.task;
    note.value = drafts.get(draftKey()) || "";
    save.disabled = !note.value.trim();
  }

  function refreshReview() {
    const prior = accepted(family.value);
    $("machine-reviewed").hidden = !prior;
    $("machine-revision").textContent = prior?.record.after || "";
    $("machine-next").textContent = prior ? "Next question · " + prior.record.next : "";
  }

  // The contribution form can run in another tab on this origin.
  window.addEventListener("storage", refreshReview);
  window.addEventListener("pageshow", refreshReview);

  async function changeFamily(chosen) {
    refreshReview();
    const name = family.value, token = ++turn;
    const frames = await machineFrames(name);
    if (token !== turn) return;
    rows = [...frames, ...entries.filter((row) => row.machines.includes(name))];
    const reference = $("machine-cad");
    reference.hidden = !cad.has(name);
    if (!reference.hidden) {
      const link = document.createElement("a");
      link.href = "https://opensourceecology.github.io/iconic-cad/machines.html";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = "Open Machine Workbench ↗";
      reference.replaceChildren(link, " and filter by “" + name + "”. " + cad.get(name));
    }
    source.replaceChildren(...rows.map((r) => new Option(
      (r.src ? "Preview" : r.kind ? "Reference" : "Album") + " · " + r.title, r.id || r.src)));
    if (chosen && rows.includes(chosen)) source.value = chosen.id;
    else if (chosen === null && frames.some((frame) => frame.src === params.get("frame")))
      source.value = params.get("frame");
    showSource();
  }

  note.oninput = () => {
    drafts.set(draftKey(), note.value);
    save.disabled = !note.value.trim();
  };
  save.onclick = () => {
    const text = [
      family.value + " · Field note for review",
      current.title, current.source || current.url, current.credit,
      current.src ? "" : "OSE Video Gallery revision " + data.source.revision,
      current.machine_task || current.task, note.value.trim(),
    ].filter(Boolean).join("\n\n");
    download(text, "ose-" + family.value.toLowerCase().replace(/\W+/g, "-") + "-note.txt", "text/plain");
  };
  family.onchange = () => changeFamily();
  source.onchange = showSource;
  await changeFamily(selected || null);
  $("machine-status").hidden = true;
  $("machine-study").hidden = false;
  if (!panel.hidden && location.hash === "#machine-media") panel.scrollIntoView();
}
