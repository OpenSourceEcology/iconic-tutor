import * as T from 'three';
import {OrbitControls} from '../vendor/three/addons/controls/OrbitControls.js';

const el = id => document.getElementById(id);
const [schema, report, mesh] = await Promise.all(['ICHL-011', 'report', 'mesh'].map(async file => {
  const res = await fetch('./data/water/' + file + '.json');
  if (!res.ok) throw new Error(file);
  return res.json();
}));
for (const id of ['front', 'back', 'frame']) el(id).href = schema.sources[id];
el('validation').textContent = report.step_solids + ' valid solids in the exported STEP file. Physical fit and code compliance remain unverified.';
for (const issue of schema.open) {
  const li = document.createElement('li');
  li.textContent = issue;
  el('issues').append(li);
}
for (const [key, p] of Object.entries(schema.parameters)) {
  const row = el('params').insertRow();
  for (const text of [key.replaceAll('_',' '), p.value + (key === 'downstream_sdr' ? '' : ' mm'), p.status])
    row.insertCell().textContent = text;
}
const view = el('view'), select = el('part');
for (const [key, [name]] of Object.entries(schema.parts)) select.add(new Option(name, key));
try {
  const renderer = new T.WebGLRenderer({antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  view.append(renderer.domElement);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .5, 120000);
  camera.up.set(0,0,1);
  const controls = new OrbitControls(camera, renderer.domElement);
  scene.add(new T.HemisphereLight(0xffffff,0x949ca0,2));
  const light = new T.DirectionalLight(0xffffff, 2.3);
  light.position.set(-1,-2,3);
  scene.add(light);
  const colors = {meter:0x202540,cover:0xf3f4ed,pipe:0x0566ca,wire:0xe1a207,wrap:0x242425,
    pit:0xcdd3cc,lid:0x343d44,gravel:0x867c69,inlet:0xb56336,left:0xb56336,right:0xb56336,stub:0xb56336};
  const parts = {};
  for (const [key,[xyz,indices]] of Object.entries(mesh)) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const obj = new T.Mesh(geo,new T.MeshStandardMaterial({color:colors[key] ?? 0xc79645,roughness:.48,metalness:.16}));
    parts[key] = obj;
    scene.add(obj);
  }
  let mode = 'cut';
  function draw() { renderer.render(scene,camera); }
  function focus() {
    const key = select.value;
    const bounds = new T.Box3();
    for (const [id, obj] of Object.entries(parts)) {
      obj.visible = key ? key === id : mode === 'pit' || !['pit','lid'].includes(id);
      if (key ? id===key : mode==='service' || (mode==='pit' ? id==='pit' :
          (mode==='meter' ? ['pack_in','meter','pack_out','cover'] : ['meter','cover','left','right','gravel']).includes(id)))
        bounds.expandByObject(obj);
    }
    el('reference').hidden = !key;
    if (key) el('reference').href = schema.sources[schema.parts[key][1]];
    for (const b of document.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', String(!key && mode===b.dataset.view));
    const size = bounds.getSize(new T.Vector3());
    const distance = Math.max(size.x/camera.aspect, size.y/camera.aspect, size.z+size.y*.4)*1.92;
    bounds.getCenter(controls.target);
    camera.position.copy(controls.target).addScaledVector(new T.Vector3(.22,-1,.35).normalize(),distance);
    controls.update();
    draw();
  }
  controls.addEventListener('change', draw);
  select.onchange = focus;
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => {
    mode = b.dataset.view;
    select.value = '';
    focus();
  };
  new ResizeObserver(() => {
    renderer.setSize(view.clientWidth, view.clientHeight);
    camera.aspect = view.clientWidth/view.clientHeight;
    camera.updateProjectionMatrix();
    focus();
  }).observe(view);
  el('hint').textContent = 'Drag to rotate · Scroll or pinch to zoom';
} catch {
  el('hint').textContent = '3D preview unavailable. Download the STEP model below.';
  select.onchange = () => {
    el('reference').hidden = !select.value;
    if (select.value) el('reference').href = schema.sources[schema.parts[select.value][1]];
  };
}
