// =====================================================
// WALL SCRUBBER — Interactive 0% -> 100% Step-by-Step 3D Assembly Scrubber
// for Wall Coach (coach.html). Steps through:
//   Bottom Plate -> Full Studs -> Kings/Jacks/Sill -> Header -> Top Plates -> OSB Sheathing -> Fasteners
// =====================================================
import * as THREE from 'three';

const IN = 25.4;
const W = 48 * IN;
const H = 96 * IN;
const D = 5.5 * IN;
const T = 1.5 * IN;
const OSB = 0.4375 * IN;

export const COACH_SCRUB_STAGES = [
  { id: 'bottom_plate', title: 'Bottom Plate',       why: 'Anchors the panel to the floor deck and carries 16″ OC stud layout marks.' },
  { id: 'studs',        title: 'Full Studs',         why: 'Carry vertical roof and floor loads straight down to the foundation.' },
  { id: 'opening',      title: 'Kings, Jacks & Sill',why: 'Frame the window rough opening so glazing never carries structural weight.' },
  { id: 'header',       title: '2×8 Double Header',  why: 'Bridges gravity loads across the window span into the jack studs.' },
  { id: 'top_plates',   title: 'Double Top Plates',  why: 'Tie every stud together and overlap adjacent panels into a rigid box.' },
  { id: 'sheathing',    title: '7/16″ OSB Sheathing',why: 'Creates a structural shear diaphragm resisting wind and racking forces.' },
  { id: 'fasteners',    title: 'Fasteners & Glazing',why: '16d framing nails at plates and 8d sheathing nails (6″/12″) lock the panel square.' },
];

function buildStageMeshes(root, isWindow, maxStage, mats) {
  root.traverse(o => { if ((o.isMesh || o.isLineSegments) && o.geometry) o.geometry.dispose(); });
  root.clear();

  const addBox = (sx, sy, sz, x, y, z, mat) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z);
    root.add(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(g), mats.edge);
    e.position.set(x, y, z);
    root.add(e);
  };

  const stages = isWindow
    ? COACH_SCRUB_STAGES
    : COACH_SCRUB_STAGES.filter(s => s.id !== 'opening' && s.id !== 'header');

  for (let i = 0; i <= maxStage && i < stages.length; i++) {
    const id = stages[i].id;
    const mat = i === maxStage ? mats.hi : mats.wood;
    const studH = H - 3 * T;
    const studZ = T + studH / 2;

    if (id === 'bottom_plate') {
      addBox(W, D, T, W / 2, D / 2, T / 2, mat);
    } else if (id === 'studs') {
      const xs = isWindow ? [T / 2, W - T / 2] : [T / 2, 16 * IN, 32 * IN, W - T / 2];
      for (const x of xs) addBox(T, D, studH, x, D / 2, studZ, mat);
    } else if (id === 'opening') {
      const roW = 30 * IN, roH = 44 * IN, sillZ = 28 * IN;
      const leftX = (W - roW) / 2, rightX = (W + roW) / 2;
      // Kings
      addBox(T, D, studH, leftX - 1.5 * T, D / 2, studZ, mat);
      addBox(T, D, studH, rightX + 1.5 * T, D / 2, studZ, mat);
      // Jacks
      const jackH = sillZ + roH - T;
      addBox(T, D, jackH, leftX - 0.5 * T, D / 2, T + jackH / 2, mat);
      addBox(T, D, jackH, rightX + 0.5 * T, D / 2, T + jackH / 2, mat);
      // Sill + lower cripples
      addBox(roW, D, T, W / 2, D / 2, sillZ - T / 2, mat);
      const cripH = sillZ - 2 * T;
      for (const cx of [W / 2 - 8 * IN, W / 2 + 8 * IN]) {
        addBox(T, D, cripH, cx, D / 2, T + cripH / 2, mat);
      }
    } else if (id === 'header') {
      const roW = 30 * IN, roH = 44 * IN, sillZ = 28 * IN;
      const hdrH = 7.25 * IN;
      addBox(roW + 2 * T, 3 * IN, hdrH, W / 2, 1.5 * IN, sillZ + roH + hdrH / 2, mat);
    } else if (id === 'top_plates') {
      addBox(W, D, T, W / 2, D / 2, H - 1.5 * T, mat);
      addBox(W, D, T, W / 2, D / 2, H - 0.5 * T, mat);
    } else if (id === 'sheathing') {
      const oMat = i === maxStage ? mats.osbHi : mats.osb;
      if (!isWindow) {
        addBox(W, OSB, H, W / 2, -OSB / 2, H / 2, oMat);
      } else {
        const roW = 30 * IN, roH = 44 * IN, sillZ = 28 * IN;
        const sideW = (W - roW) / 2;
        addBox(sideW, OSB, H, sideW / 2, -OSB / 2, H / 2, oMat);
        addBox(sideW, OSB, H, W - sideW / 2, -OSB / 2, H / 2, oMat);
        addBox(roW, OSB, sillZ, W / 2, -OSB / 2, sillZ / 2, oMat);
        const topH = H - (sillZ + roH);
        addBox(roW, OSB, topH, W / 2, -OSB / 2, sillZ + roH + topH / 2, oMat);
      }
    } else if (id === 'fasteners') {
      for (let k = 0; k <= 4; k++) {
        const nx = (W * k) / 4;
        for (const nz of [T / 2, H / 2, H - T / 2]) {
          const dot = new THREE.Mesh(new THREE.SphereGeometry(16, 8, 8), mats.nail);
          dot.position.set(nx, -OSB - 14, nz);
          root.add(dot);
        }
      }
      if (isWindow) {
        addBox(29 * IN, 16, 43 * IN, W / 2, D / 2, 28 * IN + 22 * IN, mats.glass);
      }
    }
  }
  return stages;
}

export function initCoachScrubber() {
  const host = document.getElementById('coach-scrubber');
  if (!host) return;

  let isWindow = true;
  let stepIdx = COACH_SCRUB_STAGES.length - 1;
  let playTimer = null;

  host.innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">` +
      `<div><strong style="font-size:13px;">Interactive 3D Wall Assembly Scrubber</strong> <span id="cs-pct" style="font-size:12px;color:#2f6b3c;font-weight:700;margin-left:6px;">100%</span></div>` +
      `<div style="display:flex;gap:6px;">` +
        `<button type="button" id="cs-type-window" aria-pressed="true" style="font-size:11px;padding:3px 8px;">Window Wall</button>` +
        `<button type="button" id="cs-type-plain" aria-pressed="false" style="font-size:11px;padding:3px 8px;">Plain 16″ OC Wall</button>` +
      `</div>` +
    `</div>` +
    `<div id="cs-viewport" style="width:100%;height:240px;border-radius:6px;overflow:hidden;border:1px solid var(--line,#cbd5c0);background:#0f172a;margin-bottom:8px;"></div>` +
    `<input type="range" id="cs-slider" min="0" max="${COACH_SCRUB_STAGES.length - 1}" step="1" value="${COACH_SCRUB_STAGES.length - 1}" style="width:100%;cursor:pointer;">` +
    `<div style="display:flex;align-items:center;gap:6px;margin:6px 0;">` +
      `<button type="button" id="cs-prev" style="font-size:11px;padding:4px 10px;">◀ Prev</button>` +
      `<button type="button" id="cs-play" style="font-size:11px;padding:4px 12px;font-weight:600;">▶ Play Build Sequence</button>` +
      `<button type="button" id="cs-next" style="font-size:11px;padding:4px 10px;">Next ▶</button>` +
      `<strong id="cs-stage" style="font-size:12px;margin-left:auto;"></strong>` +
    `</div>` +
    `<p id="cs-why" style="margin:4px 0 0;font-size:12px;padding:8px 10px;border-left:3px solid #2f6b3c;background:#f4f8ee;border-radius:4px;"></p>`;

  const vp = document.getElementById('cs-viewport');
  const slider = document.getElementById('cs-slider');
  const stageEl = document.getElementById('cs-stage');
  const pctEl = document.getElementById('cs-pct');
  const whyEl = document.getElementById('cs-why');
  const playBtn = document.getElementById('cs-play');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x0f172a);
  vp.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 2, 1, 40000);
  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0x3b4252, 1.0));
  const dl = new THREE.DirectionalLight(0xfff6e8, 1.05);
  dl.position.set(2200, -3400, 4200);
  scene.add(dl);

  const root = new THREE.Group();
  scene.add(root);

  const mats = {
    wood:  new THREE.MeshStandardMaterial({ color: 0xe3b972, roughness: 0.76 }),
    hi:    new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0x5c3c00, roughness: 0.5 }),
    osb:   new THREE.MeshStandardMaterial({ color: 0xcab68c, transparent: true, opacity: 0.72, roughness: 0.88 }),
    osbHi: new THREE.MeshStandardMaterial({ color: 0xf4cf6b, transparent: true, opacity: 0.85, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x7ec8e3, transparent: true, opacity: 0.45, roughness: 0.12, side: THREE.DoubleSide }),
    nail:  new THREE.MeshStandardMaterial({ color: 0x4fc3f7, emissive: 0x165a8a, roughness: 0.3, metalness: 0.7 }),
    edge:  new THREE.LineBasicMaterial({ color: 0x3b2c1a, transparent: true, opacity: 0.45 }),
  };

  function getStages() {
    return isWindow
      ? COACH_SCRUB_STAGES
      : COACH_SCRUB_STAGES.filter(s => s.id !== 'opening' && s.id !== 'header');
  }

  function apply(idx) {
    const stages = getStages();
    stepIdx = Math.max(0, Math.min(stages.length - 1, idx));
    slider.max = String(stages.length - 1);
    slider.value = String(stepIdx);
    const st = stages[stepIdx];
    stageEl.textContent = `Step ${stepIdx + 1}/${stages.length}: ${st.title}`;
    pctEl.textContent = `${Math.round(((stepIdx + 1) / stages.length) * 100)}%`;
    whyEl.textContent = st.why;
    buildStageMeshes(root, isWindow, stepIdx, mats);
  }

  slider.addEventListener('input', () => apply(Number(slider.value)));
  document.getElementById('cs-prev').addEventListener('click', () => apply(stepIdx - 1));
  document.getElementById('cs-next').addEventListener('click', () => apply(stepIdx + 1));
  document.getElementById('cs-type-window').addEventListener('click', () => {
    isWindow = true;
    document.getElementById('cs-type-window').setAttribute('aria-pressed', 'true');
    document.getElementById('cs-type-plain').setAttribute('aria-pressed', 'false');
    apply(getStages().length - 1);
  });
  document.getElementById('cs-type-plain').addEventListener('click', () => {
    isWindow = false;
    document.getElementById('cs-type-window').setAttribute('aria-pressed', 'false');
    document.getElementById('cs-type-plain').setAttribute('aria-pressed', 'true');
    apply(getStages().length - 1);
  });
  playBtn.addEventListener('click', () => {
    if (playTimer) { clearInterval(playTimer); playTimer = null; playBtn.textContent = '▶ Play Build Sequence'; return; }
    let cur = 0;
    apply(0);
    playBtn.textContent = '⏸ Pause';
    playTimer = setInterval(() => {
      cur++;
      if (cur >= getStages().length) { clearInterval(playTimer); playTimer = null; playBtn.textContent = '▶ Play Build Sequence'; return; }
      apply(cur);
    }, 1150);
  });

  function resize() {
    const rect = vp.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 560)), h = 240;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(vp);
  resize();
  apply(stepIdx);

  let az = 0.45;
  const target = new THREE.Vector3(W / 2, D / 2, H / 2);
  const radius = H * 1.55;
  function tick() {
    requestAnimationFrame(tick);
    az += 0.004;
    const polar = Math.PI * 0.37;
    camera.position.set(
      target.x + radius * Math.sin(polar) * Math.sin(az),
      target.y - radius * Math.sin(polar) * Math.cos(az),
      target.z + radius * Math.cos(polar),
    );
    camera.up.set(0, 0, 1);
    camera.lookAt(target);
    renderer.render(scene, camera);
  }
  tick();
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCoachScrubber);
  else initCoachScrubber();
}
