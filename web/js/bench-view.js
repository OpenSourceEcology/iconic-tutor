import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

// One part on a white ground. Z is up, as in the part file.
export function createPartView(host) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias: true, alpha: true}); } catch { return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.append(renderer.domElement);
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -5000, 5000);
  camera.up.set(0, 0, 1);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b39c, 2.1));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); scene.add(sun);
  const controls = new OrbitControls(camera, renderer.domElement);
  let group = null, reach = 1, center = new THREE.Vector3(), box = null;
  const paint = () => { sun.position.copy(camera.position).add(new THREE.Vector3(0, 0, reach)); renderer.render(scene, camera); };
  controls.addEventListener('change', paint);
  function fit() {
    const {clientWidth: w, clientHeight: h} = host;
    if (!w || !h || !box) return;
    renderer.setSize(w, h);
    camera.updateMatrixWorld();
    let x = 0, y = 0;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    for (const px of [box.min.x, box.max.x]) for (const py of [box.min.y, box.max.y]) for (const pz of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(px, py, pz).sub(center);
      x = Math.max(x, Math.abs(p.dot(right))); y = Math.max(y, Math.abs(p.dot(up)));
    }
    const half = Math.max(y, x * h / w) * 1.12;
    Object.assign(camera, {left: -half * w / h, right: half * w / h, top: half, bottom: -half, zoom: 1});
    camera.updateProjectionMatrix(); paint();
  }
  const directions = {turn: [1.1, -1.5, .75], front: [0, -1, 0], side: [1, 0, 0], top: [0, -.0001, 1]};
  function look(name) {
    camera.position.copy(center).add(new THREE.Vector3(...directions[name]).normalize().multiplyScalar(reach * 2));
    controls.target.copy(center); controls.update(); fit();
  }
  new ResizeObserver(fit).observe(host);
  return {
    look,
    show(mesh, keepView = false) {
      if (group) { scene.remove(group); group.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(mesh.positions, 3));
      geometry.setAttribute('normal', new THREE.BufferAttribute(mesh.normals, 3));
      group = new THREE.Group();
      group.add(new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({color: 0xe6d8b6, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1})));
      if (mesh.edges) {
        const edges = new THREE.BufferGeometry(); edges.setAttribute('position', new THREE.BufferAttribute(mesh.edges, 3));
        group.add(new THREE.LineSegments(edges, new THREE.LineBasicMaterial({color: 0x6e5a30})));
      }
      scene.add(group);
      geometry.computeBoundingBox(); box = geometry.boundingBox; box.getCenter(center); reach = box.getSize(new THREE.Vector3()).length();
      camera.near = -reach * 10; camera.far = reach * 10;
      if (keepView) { controls.target.copy(center); controls.update(); fit(); } else look('turn');
    },
  };
}
