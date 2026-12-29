import * as THREE from "three";
import { platePreview, mountSpec } from "./mount-preview.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createStudioView(element, onSelect, onTransform = null) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#f1f4e9");
  const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100000);
  camera.up.set(0, 0, 1);
  camera.position.set(1, -1, 0.85);
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  element.prepend(renderer.domElement);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  function setNavigationMode(mode) {
    if (!["pan", "orbit"].includes(mode)) throw new Error("Unknown view navigation mode.");
    controls.mouseButtons.LEFT = mode === "pan" ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    controls.touches.ONE = mode === "pan" ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    // Direct village navigation stops with the gesture, including when switching
    // from panning to orbiting. Other studio views keep their default damping.
    controls.enableDamping = false;
    controls.update();
    element.dataset.navigationMode = mode;
    renderer.domElement.style.cursor = "grab";
  }
  controls.addEventListener("change", () => {
    element.dataset.cameraPosition = camera.position.toArray().join(",");
    element.dataset.cameraTarget = controls.target.toArray().join(",");
  });
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9fae89, 2.5));
  const light = new THREE.DirectionalLight(0xffffff, 2.3);
  light.position.set(2000, -3000, 5000);
  light.castShadow = true;
  light.shadow.mapSize.set(1024, 1024);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 15;
  light.shadow.camera.near = 100;
  light.shadow.camera.far = 200000;
  const shadowExtent = 45000;
  light.shadow.camera.left = -shadowExtent;
  light.shadow.camera.right = shadowExtent;
  light.shadow.camera.top = shadowExtent;
  light.shadow.camera.bottom = -shadowExtent;
  scene.add(light);
  scene.add(light.target);

  function makeCampusGroundTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#b9c99e";
    ctx.fillRect(0, 0, 256, 256);
    const grassTones = ["#a8ba8b", "#c3d2a8", "#9db17f", "#b6c297", "#b8aa88"];
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = grassTones[i % grassTones.length];
      ctx.globalAlpha = i % 5 === 4 ? 0.22 : 0.36;
      const x = (i * 67) % 256, y = (i * 43) % 256;
      const w = 3 + (i % 8), h = 2 + (i % 6);
      ctx.fillRect(x, y, w, h);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    return tex;
  }

  function makeSolarCellTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createLinearGradient(0, 0, 128, 128);
    g.addColorStop(0, "#1d3b66");
    g.addColorStop(0.5, "#285088");
    g.addColorStop(1, "#183358");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(180,220,255,0.42)";
    ctx.lineWidth = 1.5;
    for (let x = 0; x <= 128; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke();
    }
    for (let y = 0; y <= 128; y += 16) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function makeVillageSkyTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 4; c.height = 256;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, "#7ab0e0");
    g.addColorStop(0.42, "#beddf4");
    g.addColorStop(0.74, "#eaf4ec");
    g.addColorStop(1.0, "#dce8d0");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 256);
    return new THREE.CanvasTexture(c);
  }

  function makeWoodGrainTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#e6cfa8";
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = "rgba(110,72,30,0.22)";
    for (let y = 0; y < 128; y += 12) {
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y); ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    return tex;
  }

  function makeRoofSeamTexture() {
    if (typeof document === "undefined") return null;
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#cfd8e2";
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 16) {
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(x, 0, 2, 128);
      ctx.fillStyle = "rgba(20,30,45,0.28)";
      ctx.fillRect(x + 2, 0, 2, 128);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  }

  const villageSkyTex = makeVillageSkyTexture();
  const woodGrainTex = makeWoodGrainTexture();
  const roofSeamTex = makeRoofSeamTexture();
  const campusGroundTex = makeCampusGroundTexture();
  const solarCellTex = makeSolarCellTexture();
  const shadowGroundMat = new THREE.ShadowMaterial({ opacity: 0.22 });
  const campusGroundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: campusGroundTex,
    roughness: 0.96,
    metalness: 0.0,
  });

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    shadowGroundMat,
  );
  ground.position.z = -1;
  ground.receiveShadow = true;
  ground.visible = false; // positioned & enabled inside fit() below model min.z
  scene.add(ground);

  let _lastSunHour = 13;
  let _shadowRadius = 45000;
  function setSunHour(hour) {
    _lastSunHour = Math.max(6, Math.min(18, Number(hour) || 12));
    const t = (_lastSunHour - 6) / 12; // 0..1
    const az = Math.PI * (1 - t); // PI (east) -> PI/2 (south) -> 0 (west)
    const elev = Math.max(0.18, Math.sin(t * Math.PI) * 1.15);
    const dist = Math.max(_shadowRadius * 2.5, 6000);
    const cx = Number.isFinite(controls.target.x) ? controls.target.x : 20000;
    const cy = Number.isFinite(controls.target.y) ? controls.target.y : 18000;
    light.position.set(
      cx - Math.cos(az) * Math.cos(elev) * dist,
      cy - Math.sin(az) * Math.cos(elev) * dist,
      Math.sin(elev) * dist,
    );
    const warmth = 1 - Math.sin(t * Math.PI);
    light.color.setRGB(1.0, 0.97 - warmth * 0.14, 0.93 - warmth * 0.28);
    light.intensity = 1.9 + Math.sin(t * Math.PI) * 0.65;
    light.target.position.set(cx, cy, 0);
    light.target.updateMatrixWorld();
  }
  const root = new THREE.Group();
  scene.add(root);
  const guides = new THREE.Group();
  scene.add(guides);
  const grid = new THREE.GridHelper(1000, 20, 0xc8d1b9, 0xdce2d2);
  grid.rotation.x = Math.PI / 2;
  scene.add(grid);
  let highlight = null,
    selected = null,
    comparing = false;
  let mountExploded = false,
    mountProject = false;
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  let down = null,
    gesture = null,
    suppressPick = false;
  const transform = onTransform
    ? new TransformControls(camera, renderer.domElement)
    : null;
  let transformMode = "orbit";
  if (transform) {
    scene.add(transform.getHelper());
    transform.setSpace("world");
    transform.setSize(0.85);
    transform.addEventListener("dragging-changed", (e) => {
      controls.enabled = !e.value;
    });
    transform.addEventListener("mouseDown", () => {
      gesture = {
        id: selected,
        position: transform.object.position.toArray(),
        rotation: transform.object.rotation
          .toArray()
          .slice(0, 3)
          .map(THREE.MathUtils.radToDeg),
      };
      suppressPick = true;
    });
    transform.addEventListener("objectChange", () => highlight?.update());
    transform.addEventListener("mouseUp", () => {
      if (!gesture || !transform.object) return;
      const before = gesture;
      const placement = {
        position: transform.object.position.toArray(),
        rotation: transform.object.rotation
          .toArray()
          .slice(0, 3)
          .map(THREE.MathUtils.radToDeg),
      };
      gesture = null;
      queueMicrotask(() => {
        if (
          [...placement.position, ...placement.rotation].some(
            (v, i) =>
              Math.abs(v - [...before.position, ...before.rotation][i]) > 1e-8,
          )
        )
          onTransform(before.id, placement);
      });
    });
    renderer.domElement.addEventListener("pointercancel", cancelTransform);
    window.addEventListener("blur", cancelTransform);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") cancelTransform();
    });
  }
  function cancelTransform() {
    if (!gesture) return;
    transform.reset();
    gesture = null;
    transform.dragging = false;
    transform.axis = null;
    controls.enabled = true;
  }
  function setTransformMode(mode) {
    cancelTransform();
    if (mode !== "orbit") setExploded(false);
    transformMode = mode;
    if (!transform) return;
    transform.detach();
    if (mode !== "orbit") transform.setMode(mode);
    select(selected);
  }
  function focusSelected() {
    const object = root.children.find(
      (n) => n.userData.instanceId === selected,
    );
    fit(object || root);
  }

  function resize() {
    const { width, height } = element.getBoundingClientRect();
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  new ResizeObserver(resize).observe(element);
  function tick() {
    requestAnimationFrame(tick);
    if (element.hidden || !element.clientWidth) return;
    controls.update();
    renderer.render(scene, camera);
  }
  tick();
  function clear() {
    cancelTransform();
    transform?.detach();
    root.traverse((n) => {
      if (n.isMesh) {
        n.geometry.dispose();
        n.material.dispose();
      }
    });
    root.clear();
    clearGuides();
    if (highlight) {
      scene.remove(highlight);
      highlight.dispose();
      highlight = null;
    }
  }
  function meshAsset(asset, instanceId) {
    const group = new THREE.Group();
    const isVillage = asset.domain === "village";
    if (isVillage) {
      if (ground.material !== campusGroundMat) ground.material = campusGroundMat;
      if (villageSkyTex && scene.background !== villageSkyTex) scene.background = villageSkyTex;
    } else if (ground.material !== shadowGroundMat) {
      ground.material = shadowGroundMat;
      scene.background = new THREE.Color("#f1f4e9");
    }
    for (const part of asset.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(part.mesh.vertices, 3),
      );
      g.setIndex(part.mesh.indices);
      g.computeVertexNormals();
      const pid = part.id.toLowerCase();
      const sheathing = pid.includes("osb");
      const isSolar = pid.includes("solar") || pid.includes("panel");
      const isGlass = pid.includes("glass") || pid.includes("glazing");
      const isWater = pid.includes("water_surface");
      const isRoof = pid.includes("roof") && !isGlass;
      const isWood = pid.includes("wood") || pid.includes("wall") || pid.includes("deck") || pid.includes("post") || pid.includes("kneewall");
      const isMetal = pid.includes("steel") || pid.includes("hood") || pid.includes("rib") || pid.includes("frame") || pid.includes("vessel") || pid.includes("pipe");
      const isLed = pid.includes("led");
      const map = isSolar ? solarCellTex : isRoof ? roofSeamTex : (isVillage && isWood) ? woodGrainTex : null;
      const material = new THREE.MeshStandardMaterial({
        color: isSolar ? "#ffffff" : part.color,
        map,
        emissive: isLed ? new THREE.Color(part.color) : new THREE.Color(0x000000),
        emissiveIntensity: isLed ? 0.65 : 0,
        roughness: isWater ? 0.08 : isSolar ? 0.15 : isGlass ? 0.10 : isRoof ? 0.42 : isMetal ? 0.34 : 0.80,
        flatShading: !isSolar && !isGlass && !isWater,
        metalness: isSolar ? 0.56 : isWater ? 0.26 : isRoof ? 0.38 : isGlass ? 0.18 : (asset.domain === "machines" || isMetal) ? 0.36 : 0.03,
        transparent: sheathing || isGlass || isWater,
        opacity: sheathing ? 0.32 : isWater ? 0.78 : isGlass ? 0.44 : 1,
        depthWrite: !sheathing && !isGlass,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(g, material);
      mesh.castShadow = !sheathing && !isGlass && !isWater;
      mesh.receiveShadow = true;
      mesh.userData.instanceId = instanceId;
      group.add(mesh);
    }
    group.userData.instanceId = instanceId;
    return group;
  }
  function fit(object = root) {
    const box = new THREE.Box3().setFromObject(object);
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    const vf = THREE.MathUtils.degToRad(camera.fov),
      hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect),
      distance = Math.max(
        (sphere.radius / Math.sin(Math.min(vf, hf) / 2)) * 1.1,
        5,
      );
    const direction = new THREE.Vector3(1, -1, 0.82).normalize();
    camera.position.copy(sphere.center).add(direction.multiplyScalar(distance));
    controls.target.copy(sphere.center);
    camera.near = Math.max(distance / 10000, 0.001);
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
    grid.scale.setScalar(Math.max(sphere.radius * 3, 10) / 1000);
    grid.position.set(sphere.center.x, sphere.center.y, box.min.z - 0.1);
    // Keep shadow-catcher plane and shadow frustum sized & positioned below the model
    // so machine parts (negative Z) are never sliced and large villages never clip.
    const groundSpan = Math.max(sphere.radius * 6, 1000);
    ground.scale.set(groundSpan, groundSpan, 1);
    ground.position.set(sphere.center.x, sphere.center.y, box.min.z - 0.2);
    ground.visible = true;
    _shadowRadius = Math.max(sphere.radius * 1.6, 500);
    light.shadow.camera.left = -_shadowRadius;
    light.shadow.camera.right = _shadowRadius;
    light.shadow.camera.top = _shadowRadius;
    light.shadow.camera.bottom = -_shadowRadius;
    light.shadow.camera.far = _shadowRadius * 6;
    light.shadow.camera.updateProjectionMatrix();
    setSunHour(_lastSunHour);
    controls.update();
    resize();
  }
  function select(id) {
    selected = id;
    transform?.detach();
    if (highlight) {
      scene.remove(highlight);
      highlight.dispose();
      highlight = null;
    }
    const object = root.children.find((n) => n.userData.instanceId === id);
    if (object && !comparing) {
      highlight = new THREE.BoxHelper(object, 0x769344);
      scene.add(highlight);
      if (transform && transformMode !== "orbit") transform.attach(object);
    }
  }
  function render(project, id, { fitView = false } = {}) {
    comparing = false;
    clear();
    for (const inst of project.instances) {
      const asset = project.assets.find((a) => a.id === inst.asset_id),
        group = meshAsset(asset, inst.id);
      group.userData.sourceId = asset.source_id;
      group.userData.basePosition = [...inst.position];
      group.position.fromArray(inst.position);
      group.rotation.set(
        ...inst.rotation.map((v) => THREE.MathUtils.degToRad(v)),
        "ZYX",
      );
      root.add(group);
    }
    mountProject = project.assets.some(
      (a) => a.source_id === "motor_mount_plate",
    );
    applyExploded();
    select(id);
    element.dataset.previewState = project.instances.length ? "ready" : "empty";
    element.dataset.renderedInstances = String(project.instances.length);
    resize();
    if (fitView) {
      fit();
      if (mountProject) cameraPreset("assembly");
    }
  }
  function clearGuides() {
    guides.traverse((n) => {
      if (n.isLine) {
        n.geometry.dispose();
        n.material.dispose();
      }
    });
    guides.clear();
  }
  function applyExploded() {
    clearGuides();
    if (mountProject && mountExploded) {
      const lines = [];
      for (const [x, y] of [
        [15.5, 15.5],
        [15.5, -15.5],
        [-15.5, 15.5],
        [-15.5, -15.5],
        [38, 23],
        [38, -23],
        [-38, 23],
        [-38, -23],
      ])
        lines.push(x, y, 0, x, y, 28);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(lines, 3),
      );
      const guide = new THREE.LineSegments(
        geometry,
        new THREE.LineDashedMaterial({
          color: 0x647d96,
          dashSize: 2,
          gapSize: 1,
          transparent: true,
          opacity: 0.7,
        }),
      );
      guide.computeLineDistances();
      guides.add(guide);
    }
    for (const group of root.children) {
      if (group.userData.basePosition)
        group.position.fromArray(group.userData.basePosition);
      if (
        mountProject &&
        mountExploded &&
        group.userData.sourceId === "motor_mount_plate"
      )
        group.position.z += 28;
    }
    highlight?.update();
    element.dataset.exploded = String(mountExploded && mountProject);
  }
  function setExploded(value) {
    cancelTransform();
    mountExploded = value;
    if (value && transform) {
      transformMode = "orbit";
      transform.detach();
    }
    applyExploded();
  }
  function cameraPreset(preset) {
    if (preset === "top") {
      camera.position.set(0, -0.001, 210);
      controls.target.set(0, 0, 0);
    } else {
      camera.position.set(105, -130, 120);
      controls.target.set(0, 0, -9);
    }
    camera.near = 0.01;
    camera.far = 10000;
    camera.updateProjectionMatrix();
    controls.update();
    resize();
  }
  function previewPlate(parameters) {
    const group = root.children.find(
      (g) => g.userData.sourceId === "motor_mount_plate",
    );
    if (!group) return;
    group.traverse((n) => {
      if (n.isMesh) {
        n.geometry.dispose();
        n.material.dispose();
      }
    });
    group.clear();
    group.add(platePreview(parameters, group.userData.instanceId));
    highlight?.update();
    element.dataset.livePlateWidth = String(parameters.width_mm);
    element.dataset.previewState = "proposal";
  }
  function compare(original, candidate) {
    comparing = true;
    clear();
    const w = Math.max(
      original.bounds[3] - original.bounds[0],
      candidate.bounds[3] - candidate.bounds[0],
    );
    for (const [i, a] of [original, candidate].entries()) {
      const group = meshAsset(a, null);
      group.position.set(
        -a.bounds[0] + i * w * 1.4,
        -a.bounds[1],
        -a.bounds[2],
      );
      root.add(group);
    }
    element.dataset.previewState = "comparison";
    fit();
  }
  renderer.domElement.addEventListener("pointerdown", (e) => {
    if (!gesture) suppressPick = false;
    down = [e.clientX, e.clientY];
  });
  renderer.domElement.addEventListener("pointerup", (e) => {
    if (
      suppressPick ||
      comparing ||
      !down ||
      Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5
    )
      return;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      (-(e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    ray.setFromCamera(pointer, camera);
    const hit = ray.intersectObjects(root.children, true)[0];
    if (hit?.object.userData.instanceId)
      onSelect(hit.object.userData.instanceId);
    down = null;
  });
  return {
    render,
    compare,
    fit,
    select,
    resize,
    setTransformMode,
    focusSelected,
    previewPlate,
    setExploded,
    cameraPreset,
    setNavigationMode,
    setSunHour,
  };
}
