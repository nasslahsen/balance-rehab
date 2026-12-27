// The two 3D views of the board, both from hardware/cad (balance-board.glb).
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/environments/RoomEnvironment.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";

const TILT_SCALE = 0.55;         // the drawn tilt is reduced, so the rim never goes through the floor
const SENSOR_RADIUS = 0.1775;    // metres
const SENSOR_HEIGHT = 0.046;
const SIDES = { front: [0, -1], right: [1, 0], rear: [0, 1], left: [-1, 0] };

function makeView(canvas, fov) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
  const sun = new THREE.DirectionalLight("#fff", 1.6);
  sun.position.set(-0.6, 1.2, 0.8);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.05, 10);
  const view = { renderer, scene, camera, visible: false, width: 0, height: 0 };
  new IntersectionObserver(([entry]) => (view.visible = entry.isIntersecting)).observe(canvas);
  view.fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || (w === view.width && h === view.height)) return;
    view.width = w; view.height = h;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  return view;
}

/** A flat shape lying on the floor, in its exact colour. */
function flat(geometry, color, y, opacity = 1) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  return mesh;
}

// Rings of the floor, from the board outwards: outer radius in metres and colour.
const FLOOR = [[0.265, "#FFF3D3"], [0.35, "#F9C74F"], [0.44, "#F8961E"], [0.535, "#F3722C"], [0.635, "#F94144"], [0.755, "#90BE6D"], [0.9, "#43AA8B"], [30, "#277DA1"]];

function starShape(outer) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? outer * 0.46 : outer, a = Math.PI / 2 + (i * Math.PI) / 5;
    shape[i ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  return shape;
}

/** The small game of "Your turn": tilting the board rolls a ball, which collects stars. */
function ballGame(board, onScore) {
  const TOP = 0.081, BALL = 0.015, EDGE = 0.19;
  const group = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 40, 24), new THREE.MeshStandardMaterial({ color: "#F94144", roughness: 0.3 }));
  const star = new THREE.Mesh(new THREE.ExtrudeGeometry(starShape(0.026), { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 3 }), new THREE.MeshStandardMaterial({ color: "#F9C74F", roughness: 0.4 }));
  star.rotation.x = -Math.PI / 2;
  group.add(ball, star);
  board.add(group);
  let x = 0, z = 0, vx = 0, vz = 0, fall = 0, stars = 0, pop = 1;
  const place = () => {
    const from = Math.atan2(z, x) + Math.PI + (Math.random() - 0.5) * 2, r = 0.07 + Math.random() * 0.07;
    star.position.set(Math.cos(from) * r, TOP + 0.002, Math.sin(from) * r);
    pop = 0;
  };
  const start = () => { x = z = vx = vz = fall = 0; };
  const reset = () => { start(); stars = 0; place(); };
  reset();
  return {
    group, reset,
    step(dt, tilt) {
      if (fall) {
        fall += dt; x += vx * dt; z += vz * dt;
        ball.position.set(x, TOP + BALL - 2.4 * fall * fall, z);
        if (fall > 0.35) start();
      } else {
        vx += (tilt.ml * 0.075 - vx * 1.5) * dt;
        vz += (-tilt.ap * 0.075 - vz * 1.5) * dt;
        x += vx * dt; z += vz * dt;
        ball.position.set(x, TOP + BALL, z);
        if (Math.hypot(x, z) > EDGE) fall = 0.001;
        if (Math.hypot(x - star.position.x, z - star.position.z) < 0.036) { onScore(++stars); place(); }
      }
      pop = Math.min(1, pop + dt * 4);
      star.scale.setScalar(pop * (1 + 0.12 * Math.sin(pop * Math.PI)));
    },
  };
}

function liveView(canvas, model, { tilt, colours, live, onScore, calm }) {
  const view = makeView(canvas, 24);
  const board = new THREE.Group();
  const body = model.clone();
  body.traverse((node) => { if (/^(ring_wood|foam_cap)/.test(node.name)) node.visible = false; });
  board.add(body);
  view.scene.add(board);
  const floor = new THREE.Group();
  FLOOR.forEach(([radius, colour], i) => floor.add(flat(new THREE.CircleGeometry(radius, 160), colour, -0.0004 * i)));
  const bare = new THREE.Group();   // the floor when its colours are hidden
  for (const radius of [0.265, 0.44, 0.635, 0.9]) bare.add(flat(new THREE.RingGeometry(radius - 0.0012, radius, 160), "#4a4a4a", 0));
  view.scene.add(floor, bare);
  const shadow = flat(new THREE.CircleGeometry(0.19, 96), "#7a5a12", 0.0006, 0.24);
  view.scene.add(shadow);
  const game = ballGame(board, onScore);

  const cones = Object.entries(SIDES).map(([side, [x, z]]) => {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.024, 1, 40, 1, true), new THREE.MeshBasicMaterial({ color: colours[side], toneMapped: false, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    const foot = flat(new THREE.CircleGeometry(0.024, 40), colours[side], 0.0012);
    view.scene.add(cone, foot);
    return { cone, foot, start: new THREE.Vector3(x * SENSOR_RADIUS, SENSOR_HEIGHT, z * SENSOR_RADIUS) };
  });

  const point = new THREE.Vector3();
  // Each view: direction the camera looks from, distance, height of the point it looks at.
  const VIEWS = { front: [0, 0.42, 1, 1.02, 0.02], angle: [0, 0.55, 1, 1.12, 0.02], top: [0, 1, 0.001, 1.18, 0], side: [0, 0.07, 1, 1.05, 0.05], close: [0.28, 0.16, 1, 0.62, 0.05] };
  const from = new THREE.Vector3(...VIEWS[live.view].slice(0, 3)).normalize(), to = new THREE.Vector3();
  let playing = false, distance = 1.12, aim = 0.02, time = 0;
  view.draw = (dt) => {
    if (playing !== (live.mode === "you")) { playing = !playing; if (playing) game.reset(); }
    game.group.visible = playing;
    if (playing && !live.paused) game.step(dt, tilt);
    if (!playing && !live.paused && live.view === "angle") time += dt;
    const [x, y, z, far, height] = VIEWS[live.view], ease = calm ? 1 : Math.min(1, dt * 6);
    from.lerp(to.set(x, y, z).normalize(), ease).normalize();
    distance += (far - distance) * ease;
    aim += (height - aim) * ease;
    const spin = live.view === "angle" && !playing && !calm ? Math.sin(time / 4) * 0.3 : 0;   // a slow drift while a recording plays
    view.camera.position.copy(from).applyAxisAngle(view.camera.up, spin).multiplyScalar(distance * Math.max(1, 1.1 / view.camera.aspect));
    view.camera.position.y += aim;
    view.camera.lookAt(0, aim, 0);
    body.visible = shadow.visible = live.layers.board;
    floor.visible = live.layers.floor; bare.visible = !floor.visible;
    shadow.material.color.set(floor.visible ? "#7a5a12" : "#000");
    board.rotation.set(-Math.atan(tilt.ap / 35.5) * TILT_SCALE, 0, -Math.atan(tilt.ml / 35.5) * TILT_SCALE);
    board.updateMatrixWorld();
    for (const { cone, foot, start } of cones) {
      cone.visible = foot.visible = live.layers.beams;
      board.localToWorld(point.copy(start));
      const height = Math.max(0.004, point.y);
      cone.scale.y = height;
      cone.position.set(point.x, height / 2, point.z);
      foot.position.set(point.x, 0.0012, point.z);
    }
    view.renderer.render(view.scene, view.camera);
  };
  return view;
}

const PART_OF = { plate: /^board_(plate|grip|bolts)/, dome: /^board_dome/, sensor: /^sensor_/, esp32: /^esp32_/, foam: /^foam_cap/, ring: /^ring_wood/ };

function openView(canvas, gltf, slider, picked, calm) {
  const view = makeView(canvas, 24);
  const turn = new THREE.Group();
  turn.add(gltf.scene);
  view.scene.add(turn);
  const mixer = new THREE.AnimationMixer(gltf.scene);
  const clip = gltf.animations.find((animation) => animation.name === "explode");
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopOnce); action.clampWhenFinished = true; action.play();

  // Each mesh gets its own material, so the parts that are not picked can fade.
  const meshes = [];
  gltf.scene.traverse((node) => {
    if (!node.isMesh) return;
    node.material = node.material.clone();
    let owner = node, part = null;
    while (owner && !part) { part = Object.keys(PART_OF).find((key) => PART_OF[key].test(owner.name)) ?? null; owner = owner.parent; }
    meshes.push({ node, part, opacity: 1 });
  });

  let shown = 0, goal = 0, angle = 0.35, drag = null, touched = false;
  slider.addEventListener("input", () => { touched = true; goal = shown = slider.value / 100; });
  new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !touched) goal = 1; }, { threshold: 0.6 }).observe(canvas);
  canvas.addEventListener("pointerdown", (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener("pointermove", (e) => { if (drag !== null) { angle += (e.clientX - drag) * 0.008; drag = e.clientX; } });
  for (const type of ["pointerup", "pointercancel"]) canvas.addEventListener(type, () => (drag = null));

  let time = 0;
  view.draw = (dt) => {
    time += dt;
    if (picked.part && !touched) { touched = true; goal = 1; }
    if (shown !== goal) { shown = calm ? goal : Math.min(goal, shown + dt / 2.2); slider.value = shown * 100; }
    const eased = shown * shown * (3 - 2 * shown);
    mixer.setTime(Math.min(clip.duration - 1e-3, eased * clip.duration));
    turn.rotation.y = angle + (calm || drag !== null ? 0 : Math.sin(time * 0.35) * 0.16);
    const distance = 1.2 * Math.max(1, 1.12 / view.camera.aspect);
    view.camera.position.set(0, 0.14 + distance * 0.3, distance * 0.95);
    view.camera.lookAt(0, 0.05 + 0.1 * eased, 0);
    for (const mesh of meshes) {
      const to = !picked.part || mesh.part === picked.part ? 1 : 0.13;
      mesh.opacity = calm ? to : mesh.opacity + (to - mesh.opacity) * Math.min(1, dt * 9);
      if (Math.abs(to - mesh.opacity) < 0.01) mesh.opacity = to;
      if (mesh.node.material.transparent !== mesh.opacity < 1) { mesh.node.material.transparent = mesh.opacity < 1; mesh.node.material.needsUpdate = true; }
      mesh.node.material.depthWrite = mesh.opacity === 1;
      mesh.node.material.opacity = mesh.opacity;
    }
    view.renderer.render(view.scene, view.camera);
  };
  return view;
}

export async function startBoards({ canvas, openCanvas, leanCanvas, leanTilt, slider, picked, onFrame, calm, ...options }) {
  const gltf = await new GLTFLoader().loadAsync(new URL("balance-board.glb", import.meta.url).href);
  const views = [liveView(canvas, gltf.scene, { calm, ...options }), openView(openCanvas, gltf, slider, picked, calm)];
  // The board of "Lean, and everything follows" keeps still and only tilts.
  views.push(liveView(leanCanvas, gltf.scene, { calm, ...options, tilt: leanTilt, live: { mode: "lean", view: "front", paused: false, layers: { beams: true, board: true, floor: true } } }));
  let last = performance.now();
  requestAnimationFrame(function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (views[0].visible) onFrame(dt);
    for (const view of views) if (view.visible) { view.fit(); if (view.width) view.draw(dt); view.renderer.domElement.parentElement.classList.add("ready"); }
    requestAnimationFrame(tick);
  });
}
