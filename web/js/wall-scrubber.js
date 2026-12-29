import {fitStud} from './stud-fit.js';
import {mountFieldViewer} from './workshop-view.js';
import * as THREE from 'three';
import {practice} from './wall-practice.js';
import {recordSkill,logAttempt} from './skills.js';

import {WALL_MODELS} from './coach-walls.js';

// CAD panel-local boxes in mm, with the exterior sheathing on the negative Y side.
export const COACH_SCRUB_STAGES = WALL_MODELS.window.stages;

function buildStageMeshes(root, model, maxStage, mats, ghost = false, fit) {
  root.traverse(o => o.geometry?.dispose());
  root.clear();
  const {width, depth, height, osb, opening, stages} = model;
  for (const [i,stage] of stages.slice(0,maxStage+1).entries()) {
    const active = i === maxStage, preview = active && ghost;
    function addBox([x,y,z,w,d,h], mat) {
      const g = new THREE.BoxGeometry(w,d,h);
      const mesh = new THREE.Mesh(g,preview ? mats.ghost : mat);
      mesh.position.set(x+w/2,y+d/2,z+h/2);
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(g), mats.edge);
      edge.position.copy(mesh.position);
      root.add(mesh,edge);
    }
    for (const {role,box} of stage.boxes) {
      if (fit?.fits && box===fit.member.box && !preview) {
        const g=new THREE.BufferGeometry();
        g.setAttribute('position',new THREE.BufferAttribute(fit.mesh.positions.slice(),3));
        g.setAttribute('normal',new THREE.BufferAttribute(fit.mesh.normals.slice(),3));
        g.scale(fit.scale,fit.scale,fit.scale);
        g.translate(...box.slice(0,3));
        const mesh=new THREE.Mesh(g,mats.bench);
        mesh.userData.front=box;
        root.add(mesh,new THREE.LineSegments(new THREE.EdgesGeometry(g,30),mats.edge));
        continue;
      }
      const material = role === 'sheathing' ? (active ? mats.osbHi : mats.osb) : (active ? mats.hi : mats.wood);
      addBox(box,material);
    }
    if (stage.id !== 'fasteners') continue;
    // CAD's assembly viewer uses illustrative fasteners and a glazing inset.
    const count = Math.max(4,Math.round(width/305));
    for (let k = 0; k <= count; k++) {
      for (const z of [20,height-20,height/2]) {
        if (z === height/2 && k !== 0 && k !== count) continue;
        const dot = new THREE.Mesh(new THREE.SphereGeometry(14,8,8),preview ? mats.ghost : mats.nail);
        dot.position.set(20 + (width-40)*k/count,-osb-12,z);
        root.add(dot);
      }
    }
    if (['window','sliding'].includes(opening?.type)) {
      addBox([(width-opening.width)/2+10,depth/2-7,opening.sill+10,
        opening.width-20,14,opening.height-20],mats.glass);
    }
  }
}

export function initCoachScrubber() {
  const host = document.getElementById('coach-scrubber');
  if (!host) return;

  const catalog = Object.values(WALL_MODELS);
  const panelId = new URLSearchParams(location.search).get('panel');
  let model = catalog.find(m=>m.id===panelId) || WALL_MODELS.window;
  const assessed = () => model===WALL_MODELS.plain || model===WALL_MODELS.window;
  let stepIdx = COACH_SCRUB_STAGES.length - 1;
  let playTimer = null;
  let run;

  host.innerHTML =
    `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">` +
      `<div><strong style="font-size:13px;">Wall assembly</strong> <span id="cs-pct" style="font-size:12px;color:#2f6b3c;font-weight:700;margin-left:6px;">100%</span></div>` +
      `<div style="display:flex;gap:6px;">` +
        `<button type="button" id="cs-type-window" aria-pressed="true" style="font-size:11px;padding:3px 8px;">Window 36″ × 48″</button>` +
        `<button type="button" id="cs-type-plain" aria-pressed="false" style="font-size:11px;padding:3px 8px;">Plain 16″ OC Wall</button>` +
      `</div>` +
    `</div>` +
    `<div id="cs-viewport" style="width:100%;height:240px;border-radius:6px;overflow:hidden;border:1px solid var(--line,#cbd5c0);background:#0f172a;margin-bottom:8px;"></div>` +
    `<div id="cs-watch"><input aria-label="Wall assembly step" type="range" id="cs-slider" min="0" max="${COACH_SCRUB_STAGES.length - 1}" step="1" value="${COACH_SCRUB_STAGES.length - 1}" style="width:100%;cursor:pointer;">` +
    `<div style="display:flex;align-items:center;gap:6px;margin:6px 0;">` +
      `<button type="button" id="cs-prev" style="font-size:11px;padding:4px 10px;">◀ Prev</button>` +
      `<button type="button" id="cs-play" style="font-size:11px;padding:4px 12px;font-weight:600;">▶ Play Build Sequence</button>` +
      `<button type="button" id="cs-next" style="font-size:11px;padding:4px 10px;">Next ▶</button>` +
      `<strong id="cs-stage" style="font-size:12px;margin-left:auto;"></strong>` +
    `</div>` +
    `<p id="cs-why" style="margin:4px 0 0;font-size:12px;padding:8px 10px;border-left:3px solid #2f6b3c;background:#f4f8ee;border-radius:4px;"></p></div>
    <div id="cs-exercise" hidden>
      <strong id="cs-question"></strong>
      <div id="cs-options"></div>
      <p role="status" id="cs-answer"></p>
      <button type="button" id="cs-hint">Hint</button>
      <button type="button" id="cs-reset">Retry</button>
    </div>
    <div id="cs-actions">
      <button type="button" id="cs-practice">Build it yourself</button>
      <button type="button" id="cs-spin" aria-pressed="false">Rotate</button>
      <span>Practice model only. Follow the sequence shown here.</span>
    </div>
    <small>Iconic CAD · <code id="cs-source"></code> · <a href="https://github.com/OpenSourceEcology/iconic-cad/blob/main/web/js/members.js" target="_blank" rel="noopener">Framing source ↗</a></small>`;

  const selector = document.createElement('select');
  selector.id = 'cs-catalog';
  selector.setAttribute('aria-label','CAD panel');
  selector.style.cssText = 'width:100%;margin:6px 0;padding:6px';
  for (const m of catalog) selector.add(new Option((m.retired?'Legacy · ':'')+m.label+' · '+m.id,m.id));
  const bill = document.createElement('details');
  bill.style.cssText = 'font-size:13px;margin-bottom:8px';
  const compare=document.createElement('label');
  const useStud=document.createElement('input');
  useStud.type='checkbox';
  useStud.checked=new URLSearchParams(location.search).get('bench')==='stud';
  const description=document.createElement('span');
  compare.append(useStud,description);
  compare.style.fontSize='13px';
  host.firstElementChild.after(selector,bill,compare);
  let fit;
  let part;
  try { part=JSON.parse(localStorage.getItem('iconic.bench'))?.part; } catch {}
  useStud.onchange=()=>{if (useStud.checked) {watch();apply(model.stages.findIndex(s=>s.boxes.includes(fit.member)));} else draw(stepIdx);};
  function syncPanel() {
    selector.value = model.id;
    try {fit=fitStud(part,model);} catch {fit=null;}
    compare.hidden=!fit;
    useStud.hidden=!fit?.fits;
    description.textContent=fit?.fits ?
      ' Preview my Part Bench stud · '+fit.holes+' holes. Size match only. CAD and the stock list stay unchanged.' :
      fit ? 'Part Bench stud differs in width, depth and length by '+fit.delta.map(n=>n.toFixed(1)).join(', ')+' mm respectively.' : '';
    byId('type-window').setAttribute('aria-pressed', String(model===WALL_MODELS.window));
    byId('type-plain').setAttribute('aria-pressed', String(model===WALL_MODELS.plain));
    const summary=document.createElement('summary');
    const cost=model.stock.reduce((n,r)=>n+r.qty*(r.rate||0),0);
    summary.textContent='CAD materials · '+(model.stock.some(r=>r.rate==null)?'partial ':'')+'$'+cost.toFixed(2);
    bill.replaceChildren(summary);
    for (const r of model.stock) {
      const line=document.createElement('div');
      line.textContent=r.qty+' × '+r.description+' · '+(r.rate==null?'unpriced':'$'+(r.qty*r.rate).toFixed(2));
      bill.append(line);
    }
    bill.append('Sample catalog prices for one panel. Assembly and installed fixtures excluded.');
  }
  const vp = document.getElementById('cs-viewport');
  const slider = document.getElementById('cs-slider');
  const stageEl = document.getElementById('cs-stage');
  const pctEl = document.getElementById('cs-pct');
  const whyEl = document.getElementById('cs-why');
  const playBtn = document.getElementById('cs-play');

  const byId = id => document.getElementById('cs-' + id);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {antialias:true});
  const renderer = context && new THREE.WebGLRenderer({ canvas, context, antialias:true });
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x0f172a);
  } else {
    byId('spin').hidden = true;
    canvas.width = 600; canvas.height = 480;
    canvas.style.cssText = 'max-width:100%;height:240px;display:block;margin:auto;object-fit:contain';
  }
  vp.appendChild(canvas);
  // Project the same mesh boxes onto a front elevation on computers without WebGL.
  function draw(stage, ghost = false) {
    byId('source').textContent = model.id;
    compare.hidden=!!run || !fit;
    buildStageMeshes(root, model, stage, mats, ghost, useStud.checked && !run ? fit : null);
    if (renderer) { paint(); return; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1,0,0,1,0,0);
    ctx.clearRect(0,0,600,480);
    const scale=Math.min(460/model.height,570/model.width);
    ctx.translate(300 - scale*model.width/2,240+scale*model.height/2);
    ctx.scale(scale,-scale);
    ctx.lineWidth = 5;
    for (const mesh of root.children.filter(o => o.isMesh)) {
      if (mesh.userData.front) {
        const [x,,z,w,,h]=mesh.userData.front;
        ctx.fillStyle='#41c5a6';
        ctx.fillRect(x,z,w,h);
        continue;
      }
      const {x,z} = mesh.position;
      const {width,depth,radius} = mesh.geometry.parameters;
      const w = width || 2*radius, h = depth || 2*radius;
      ctx.fillStyle = '#' + mesh.material.color.getHexString();
      ctx.globalAlpha = mesh.material.opacity;
      ctx.fillRect(x-w/2,z-h/2,w,h);
      ctx.strokeRect(x-w/2,z-h/2,w,h);
    }
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 2, 1, 40000);
  scene.add(new THREE.HemisphereLight(0xf2f7ff, 0x3b4252, 1.0));
  const dl = new THREE.DirectionalLight(0xfff6e8, 1.05);
  dl.position.set(2200, -3400, 4200);
  scene.add(dl);

  const root = new THREE.Group();
  scene.add(root);

  const mats = {
    bench: new THREE.MeshStandardMaterial({color:0x41c5a6,roughness:.68}),
    ghost: new THREE.MeshBasicMaterial({ color: 0x65caff, transparent:true, opacity:0.53 }),
    wood:  new THREE.MeshStandardMaterial({ color: 0xe3b972, roughness: 0.76 }),
    hi:    new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0x5c3c00, roughness: 0.5 }),
    osb:   new THREE.MeshStandardMaterial({ color: 0xcab68c, transparent: true, opacity: 0.72, roughness: 0.88 }),
    osbHi: new THREE.MeshStandardMaterial({ color: 0xf4cf6b, transparent: true, opacity: 0.85, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x7ec8e3, transparent: true, opacity: 0.45, roughness: 0.12, side: THREE.DoubleSide }),
    nail:  new THREE.MeshStandardMaterial({ color: 0x4fc3f7, emissive: 0x165a8a, roughness: 0.3, metalness: 0.7 }),
    edge:  new THREE.LineBasicMaterial({ color: 0x3b2c1a, transparent: true, opacity: 0.45 }),
  };

  function apply(idx) {
    const stages = model.stages;
    stepIdx = Math.max(0, Math.min(stages.length - 1, idx));
    slider.max = String(stages.length - 1);
    slider.value = String(stepIdx);
    const st = stages[stepIdx];
    stageEl.textContent = `Step ${stepIdx + 1}/${stages.length}: ${st.title}`;
    pctEl.textContent = `${Math.round(((stepIdx + 1) / stages.length) * 100)}%`;
    whyEl.textContent = st.why;
    draw(stepIdx);
  }

  function stop() {
    clearInterval(playTimer);
    playTimer = null;
    playBtn.textContent = '▶ Play Build Sequence';
  }
  function watch() {
    stop();
    run = null;
    byId('watch').hidden = false;
    byId('exercise').hidden = true;
    byId('practice').textContent = 'Build it yourself';
    apply(model.stages.length - 1);
  }
  function begin() {
    stop();
    run = practice(model.stages);
    byId('watch').hidden = true;
    byId('exercise').hidden = false;
    byId('practice').textContent = 'Watch sequence';
    byId('answer').textContent = !assessed() ? 'Practice this panel in order. Skill checks use the two reference panels.' : 'Choose each group in order. Finish without hints or mistakes to earn this skill.';
    updateExercise();
  }
  function updateExercise(response) {
    const stages = model.stages;
    if (assessed() && response && !response.correct) logAttempt(model.opening ? 'coach' : 'plain',stages[run.index].title);
    const ghost = !!response?.ghost;
    draw(run.index - (ghost ? 0 : 1), ghost);
    pctEl.textContent = run.index + ' / ' + stages.length;
    byId('question').textContent = run.complete ? 'Panel assembled' : run.index ? 'Which group comes next?' : 'Which piece goes down first?';
    if (response) byId('answer').textContent = (response.correct === false ? 'Try again. ' : '') + response.text;
    byId('hint').hidden = run.complete;
    const options = byId('options');
    options.replaceChildren();
    if (run.complete) {
      if (!assessed()) {
        byId('answer').textContent += ' Practice complete. Select the plain or window reference panel for skill credit.';
      } else if (run.passed) {
        const name = model.opening ? 'Window wall' : 'Plain wall';
        recordSkill(model.opening ? 'coach' : 'plain', {name:model.id, steps:run.index});
        byId('answer').textContent += ' Skill earned · ' + name + '.';
      } else {
        byId('answer').textContent += ' Guided build complete. Retry without help to earn this skill.';
      }
      byId('reset').focus({preventScroll:true});
      return;
    }
    for (const stage of stages.slice(run.index).sort((a,b) => a.title.localeCompare(b.title))) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = stage.title;
      button.addEventListener('click', () => updateExercise(run.choose(stage.id)));
      options.append(button);
    }
    if (response) options.firstElementChild.focus({preventScroll:true});
  }
  byId('practice').onclick = () => run ? watch() : begin();
  byId('reset').onclick = begin;
  byId('hint').onclick = () => updateExercise(run.hint());
  slider.addEventListener('input', () => { stop(); apply(Number(slider.value)); });
  byId('prev').onclick = () => { stop(); apply(stepIdx - 1); };
  byId('next').onclick = () => { stop(); apply(stepIdx + 1); };
  function changeWall(next) {
    model=next;
    syncPanel();
    if (run) begin(); else watch();
  }
  selector.onchange = () => changeWall(catalog[selector.selectedIndex]);
  byId('type-window').onclick = () => changeWall(WALL_MODELS.window);
  byId('type-plain').onclick = () => changeWall(WALL_MODELS.plain);
  syncPanel();
  stepIdx=useStud.checked && fit?.fits ? model.stages.findIndex(s=>s.boxes.includes(fit.member)) : model.stages.length-1;
  playBtn.addEventListener('click', () => {
    if (playTimer) { stop(); return; }
    let cur = 0;
    apply(0);
    playBtn.textContent = '⏸ Pause';
    playTimer = setInterval(() => {
      cur++;
      if (cur >= model.stages.length) { stop(); return; }
      apply(cur);
    }, 1150);
  });

  mountFieldViewer(host);
  if (!renderer) { apply(stepIdx); return; }
  function resize() {
    const rect = vp.getBoundingClientRect();
    const w = Math.max(260, Math.round(rect.width || 560)), h = 240;
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = `${h}px`;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    paint();
  }

  let az = 0.45;
  let spinning = false, frame;
  byId('spin').onclick = () => {
    spinning = !spinning;
    if (spinning) tick(); else cancelAnimationFrame(frame);
    byId('spin').setAttribute('aria-pressed', String(spinning));
    byId('spin').textContent = spinning ? 'Pause rotation' : 'Rotate';
  };
  const target = new THREE.Vector3();
  function tick() {
    frame = requestAnimationFrame(tick);
    az += 0.004;
    paint();
  }
  function paint() {
    target.set(model.width/2,model.depth/2,model.height/2);
    const radius = Math.max(model.height*1.65,model.width*1.65/camera.aspect);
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
  new ResizeObserver(resize).observe(vp);
  resize();
  apply(stepIdx);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initCoachScrubber);
  else initCoachScrubber();
}
