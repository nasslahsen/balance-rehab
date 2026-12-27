import { placeEllipse, predictionEllipse, smoothPath } from "./sway.js";

const $ = (id) => document.getElementById(id);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const visits = await (await fetch(new URL("visits.json", import.meta.url))).json();

const touch = matchMedia("(hover: none)").matches;
const press = (selector, test) => document.querySelectorAll(selector).forEach((b) => b.setAttribute("aria-pressed", test(b)));

/* ---------- Games ---------- */
const GAMES = [
  ["weight", "Weight shift", "Lean to fly the balloon to each target. Trains moving the weight with control."],
  ["balloon", "Balloon pop", "Pop each balloon with the hand of its color. Trains reaction and reach."],
  ["reach", "Reach and touch", "Touch the fruit before it disappears. Trains reaching and coordination."],
  ["squat", "Squat", "Go down to the line, then stand back up. Trains the control of knees and hips."],
  ["path", "Path following", "Follow the dot around a figure eight. Trains precise movements."],
  ["maze", "Balance maze", "Lean through every turn of the route. Trains coordination in all directions."],
  ["still", "Stillness", "Keep the body inside the circle. Trains standing still."],
  ["leg", "Single-leg balance", "Lift one foot and hold. Trains stability on one leg."],
  ["obstacle", "Obstacle avoidance", "Steer the boat through each gap. Trains anticipating a movement."],
];
const POSED = ["balloon", "reach", "squat", "leg"];   // these four start in their own pose, the others standing
const grid = $("game-grid");
grid.innerHTML = GAMES.map(([id, name, text], i) => `<button type="button" data-game="${id}" class="${i ? "" : "big"}" aria-pressed="${!i}"><video muted loop playsinline preload="none" poster="assets/games/${id}.webp" src="assets/games/${id}.mp4" aria-hidden="true"></video><video class="cam" muted loop playsinline preload="none" poster="assets/person/${POSED.includes(id) ? id : "cam"}.webp" src="assets/person/${id}.mp4" aria-hidden="true"></video><span><b>${name}</b><i>${text}</i></span></button>`).join("");
grid.addEventListener("click", (event) => {
  const next = event.target.closest("button"), old = grid.querySelector(".big");
  if (!next || next === old) return;
  const before = [next, old].map((tile) => tile.getBoundingClientRect());
  const mark = document.createComment("");   // the two tiles trade places
  next.replaceWith(mark); old.replaceWith(next); mark.replaceWith(old);
  next.classList.add("big"); old.classList.remove("big");
  next.setAttribute("aria-pressed", "true"); old.setAttribute("aria-pressed", "false");
  next.focus({ preventScroll: true });
  [next, old].forEach((tile, i) => {
    if (!calm) tile.querySelectorAll("video").forEach((video) => video.play().catch(() => {}));
    const now = tile.getBoundingClientRect(), was = before[i];
    if (!calm) tile.animate([{ transformOrigin: "0 0", transform: `translate(${was.x - now.x}px, ${was.y - now.y}px) scale(${was.width / now.width}, ${was.height / now.height})` }, { transformOrigin: "0 0", transform: "none" }], { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" });
  });
});
if (!calm) {
  const watch = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => (isIntersecting ? target.play().catch(() => {}) : target.pause())), { threshold: 0.15 });
  document.querySelectorAll(".games video").forEach((video) => watch.observe(video));
  // The person leans exactly when the game moves: both films have the same length and keep the same time.
  document.querySelectorAll(".games .cam").forEach((cam) => {
    const game = cam.previousElementSibling;
    game.addEventListener("timeupdate", () => { 
      if (cam.readyState < 2 || Math.abs(cam.currentTime - game.currentTime) < 0.12) return;
      // Some servers cannot start a film in the middle: there, wait for the game to start again.
      if (cam.seekable.length && cam.seekable.end(0) > game.currentTime) cam.currentTime = game.currentTime;
      else if (game.currentTime < 0.4) cam.currentTime = 0;
    });
  });
}

/* ---------- The app: real pictures, opened from the tabs or from the app's own menu ---------- */
const PAGES = [
  ["dashboard", "Dashboard", "The dashboard shows which patients need attention first.", 0],
  ["patient", "Patient", "Each patient has a record with today's visit, past tests, training and reports.", 1],
  ["test", "Test", "Choose one of four tests, and record it with the webcam, the board or both.", 2],
  ["recording", "Recording", "During the test, the app draws the sway and scores it live. This one uses simulated signals.", null],
  ["result", "Result", "The result gives a score, the shape of the sway and a short reading. It can be saved as a PDF.", 2],
  ["training", "Training", "The app suggests games and a level from the patient's last results.", 3],
  ["game", "Game", "In a game, the character copies the patient, and each good move counts.", null],
  ["progress", "Progress", "The four tests are followed from one visit to the next.", 4],
];
const FILMS = ["recording", "game"];
const MENU = ["dashboard", "patient", "test", "training", "progress"];
const tabs = document.querySelector("#app .docs"), view = $("app-view");
tabs.innerHTML = PAGES.map(([id, name]) => `<button type="button" role="tab" id="tab-${id}" aria-controls="app-view">${name}</button>`).join("");
view.innerHTML = PAGES.map(([id, , text], i) => FILMS.includes(id) ? `<video class="shot" src="assets/screens/${id}.mp4" poster="assets/screens/${id}.webp" muted loop playsinline preload="none" aria-label="${text}"></video>` : `<img class="shot" src="assets/screens/${id}.webp" width="2160" height="1350" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} alt="${text}">`).join("")
  + MENU.map((id, i) => `<button type="button" class="menu" data-page="${id}" style="top:${10.2 + i * 5.33}%" tabindex="-1" aria-hidden="true"></button>`).join("");
function openPage(id, focus) {
  const index = PAGES.findIndex((page) => page[0] === id);
  [...tabs.children].forEach((tab, i) => { tab.setAttribute("aria-selected", i === index); tab.tabIndex = i === index ? 0 : -1; });
  view.querySelectorAll(".shot").forEach((shot, i) => {
    shot.classList.toggle("on", i === index);
    if (shot.pause) i === index && !calm ? shot.play().catch(() => {}) : shot.pause();
    else if (i === index) shot.loading = "eager";
  });
  view.scrollLeft = 0;
  view.classList.toggle("full", PAGES[index][3] === null);
  view.setAttribute("aria-labelledby", `tab-${id}`);
  $("app-text").textContent = PAGES[index][2];
  const tab = tabs.children[index];
  if (focus) tab.focus({ preventScroll: true });
  tabs.scrollTo({ left: tab.offsetLeft - tabs.clientWidth / 2 + tab.offsetWidth / 2, behavior: calm ? "auto" : "smooth" });
}
[...tabs.children].forEach((tab, i) => {
  tab.addEventListener("click", () => openPage(PAGES[i][0]));
  tab.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); openPage(PAGES[(i + step + PAGES.length) % PAGES.length][0], true); }
  });
});
view.addEventListener("click", (e) => e.target.dataset.page && openPage(e.target.dataset.page));
openPage("dashboard");

/* ---------- Features ---------- */
const FEATURES = [
  ["test", "f-tests", "Four balance tests", "Eyes open or closed, on a steady or unstable board.", "#F7A928", "#C9430F"],
  ["recording", "f-live", "Live recording", "The sway is drawn while the patient stands.", "#4FA6CB", "#17536F"],
  ["result", "f-shape", "A measured sway", "Its area, speed and direction, and a score out of 100.", "#F3722C", "#A83208"],
  ["#tracking", "f-tracking", "Body tracking", "MediaPipe follows the body from a simple webcam.", "#F94144", "#A50F35"],
  ["training", "f-games", "Games that fit", "Three of the nine are suggested from the last test.", "#8C7BE0", "#4A35A8"],
  ["training", "f-levels", "Three levels", "Two good runs in a row, and the next level is suggested.", "#F0568C", "#A01E63"],
  ["progress", "f-progress", "Progress over time", "Every test is compared with the visits before.", "#90BE6D", "#2C6B39"],
  ["#report", "f-report", "A PDF report", "The visit is summed up, ready to print or send.", "#43AA8B", "#12614E"],
];
$("feature-grid").innerHTML = FEATURES.map(([page, img, name, text, from, to]) => `<a href="${page[0] === "#" ? page : "#app"}" data-open="${page}" style="background:linear-gradient(160deg,${from},${to} 92%)"><img src="assets/screens/${img}.webp" loading="lazy" alt=""><h3>${name}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></h3><p>${text}</p></a>`).join("").replaceAll("screens/../", "");
$("feature-grid").addEventListener("click", (e) => { const tile = e.target.closest("a"); if (tile && tile.dataset.open[0] !== "#") openPage(tile.dataset.open); });

/* ---------- MediaPipe: four movements on the board, in the app's own colours (webcamConfig.js) ---------- */
const POINTS = await (await fetch(new URL("points.json", import.meta.url))).json();   // the lines between points, and the side-to-side lean
const placed = (set, lean) => POINTS[set].map((axes) => axes.map(([a, b, c, d]) => +(a + lean * (b + lean * (c + lean * d))).toFixed(1)));
const SIDE = ["Left", "Right"], TORSO = [11, 12, 23, 24];
const BODY_NAMES = ["Nose", "Left eye, inner", "Left eye", "Left eye, outer", "Right eye, inner", "Right eye", "Right eye, outer", "Left ear", "Right ear", "Mouth, left", "Mouth, right",
  ...["shoulder", "elbow", "wrist", "little finger", "index finger", "thumb", "hip", "knee", "ankle", "heel", "toes"].flatMap((part) => SIDE.map((side) => `${side} ${part}`))];
const finger = (i) => (i ? `${["thumb", "index finger", "middle finger", "ring finger", "little finger"][Math.floor((i - 1) / 4)]}` : "wrist");
// Each set: name, colour of the lines and of the points, lines, size of a point, number of the first point, names.
const SETS = [
  ["body", "Body", "#90BE6D", "#43AA8B", POINTS.bodyLines, 5.2, 0, (i) => BODY_NAMES[i]],
  ["left", "Left hand", "#6CB4D0", "#6CB4D0", POINTS.handLines, 2.6, 33, (i) => `Left hand, ${finger(i)}`],
  ["right", "Right hand", "#F94144", "#F94144", POINTS.handLines, 2.6, 54, (i) => `Right hand, ${finger(i)}`],
];
const COUNT = [33, 21, 21];
// moves.json: 40 moments of each 4.8 s film, with the 75 points in the picture ("at") and in space ("deep", in steps of 5 mm).
const FILM = 4.8, MOMENTS = 40, WIDE = 594, HIGH = 922;
const MOVES = {
  lean: { name: "Lean", peak: 10, game: ["weight", "Weight shift"], reads: "Trunk lean", most: 2, line: 0, note: () => "Leaning moves the balloon, the boat or the ball." },
  reach: { name: "Reach", peak: 10, game: ["balloon", "Balloon pop"], reads: "Highest hand", most: 100, line: 0, note: () => "The fingertip is the hand of the player." },
  squat: { name: "Squat", peak: 20, game: ["squat", "Squat"], reads: "Squat depth", most: 40, line: 15, note: (v) => (v >= 15 ? "Deep enough: the line of the first level is reached." : "The line is the target of the first level.") },
  leg: { name: "One leg", peak: 20, game: ["leg", "Single-leg balance"], reads: "Foot lifted", most: 20, line: 4.5, note: (v) => (v >= 4.5 ? "Above the line, the app counts the seconds on one leg." : "The line is where the app counts a lifted foot.") },
};
const TRACKS = await (await fetch(new URL("person/moves.json", import.meta.url))).json();
const shown = { move: "lean", moment: 10, turn: 0, swing: 0, drag: null, hidden: new Set(), seen: false };
$("moves").innerHTML = Object.entries(MOVES).map(([id, { name }]) => `<button type="button" data-move="${id}">${name}</button>`).join("");
$("points").innerHTML = SETS.map(([id, , line, dot, lines, r, , name], n) => `<g data-set="${id}" stroke-linecap="round">${lines.map(([a, b]) => `<path stroke="${id === "body" && TORSO.includes(a) && TORSO.includes(b) ? "#F9C74F" : line}" stroke-width="${id === "body" ? (a < 11 ? 1.8 : 5) : 2.2}"/>`).join("")}${Array.from({ length: COUNT[n] }, (_, i) => `<circle r="${id === "body" && i < 11 ? 2.4 : r}" fill="${dot}" data-name="${name(i)}"/>`).join("")}</g>`).join("");

/** Points of a picture as shares of a 16:9 webcam image of the same height, which is what the app reads. */
const inWebcam = (at, w, h) => at.map(([x, y]) => [0.5 + (x - w / 2) / (h * (16 / 9)), y / h]);
/** The points at a moment that may fall between two stored ones. */
function between(list, size, moment) {
  const i = Math.floor(moment) % MOMENTS, f = moment - Math.floor(moment), a = list[i], b = list[(i + 1) % MOMENTS];
  return Array.from({ length: a.length / size }, (_, n) => Array.from({ length: size }, (_, k) => a[n * size + k] + (b[n * size + k] - a[n * size + k]) * f));
}
const mid = (at, a, b) => [(at[a][0] + at[b][0]) / 2, (at[a][1] + at[b][1]) / 2];
const trunkLean = (at) => { const up = mid(at, 11, 12), low = mid(at, 23, 24); return Math.atan2(up[0] - low[0], low[1] - up[1]) * (180 / Math.PI); };
const bend = (a, b, c) => { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * (180 / Math.PI); };
const legHeight = (at) => Math.max(at[27][1], at[28][1]) - mid(at, 23, 24)[1];
// The app's formulas: postureMetrics.js for the score, engine/control.js for what moves the games.
const READ = {
  lean: (at) => Math.abs(trunkLean(at)),
  reach: (at) => ((0.5 - Math.min(at[19][1], at[20][1]) ) * 2.1 + 1) * 50,
  squat: (at, start) => {
    const drop = 1 - legHeight(at) / legHeight(start), knee = Math.min(bend(at[23], at[25], at[27]), bend(at[24], at[26], at[28]));
    return Math.max(drop, Math.min(1, Math.max(0, (170 - knee) / 70)) * 0.45, 0) * 100;
  },
  leg: (at) => Math.max(Math.abs(at[27][1] - at[28][1]), Math.abs(at[31][1] - at[32][1])) * 100,
};
function measure(points) {
  const at = inWebcam(points, WIDE, HIGH);
  const { most, line, note } = MOVES[shown.move], start = inWebcam(between(TRACKS[shown.move].at, 2, 0), WIDE, HIGH), value = READ[shown.move](at, start), unit = shown.move === "lean" ? "°" : "%";
  $("r-value").textContent = (unit === "°" ? value.toFixed(1) : Math.round(value)) + unit;
  $("r-bar").style.width = `${Math.min(100, (value / most) * 100)}%`;
  $("r-bar").style.background = line && value < line ? "#F8961E" : "#90BE6D";
  $("r-note").textContent = note(value);
  const trunk = Math.abs(trunkLean(at)), level = (a, b) => Math.abs(at[a][1] - at[b][1]) * 100, shoulders = level(11, 12), hips = level(23, 24);
  const centre = Math.abs((mid(at, 11, 12)[0] + mid(at, 23, 24)[0]) / 2 - 0.5) * 100;
  $("m-trunk").textContent = `${trunk.toFixed(1)}°`; $("m-shoulders").textContent = `${shoulders.toFixed(1)}%`; $("m-hips").textContent = `${hips.toFixed(1)}%`;
  $("m-score").textContent = Math.min(99, Math.max(35, Math.round(100 - 2.1 * trunk - 1.4 * shoulders - 1.2 * hips - 0.8 * centre)));
}
const marks = SETS.map(([id, , , , lines, , first]) => [lines, first, ...["path", "circle"].map((kind) => [...$("points").querySelectorAll(`[data-set=${id}] ${kind}`)])]);
function follow(moment) {
  shown.moment = moment;
  const at = between(TRACKS[shown.move].at, 2, moment);
  marks.forEach(([lines, first, paths, dots]) => {
    paths.forEach((path, i) => path.setAttribute("d", `M${at[first + lines[i][0]]}L${at[first + lines[i][1]]}`));
    dots.forEach((dot, i) => { dot.setAttribute("cx", at[first + i][0]); dot.setAttribute("cy", at[first + i][1]); });
  });
  measure(at);
}

/* The same points in space, drawn from any side */
const deep = $("deep"), ink = deep.getContext("2d");
const RINGS = [[92, "#F94144"], [77, "#F3722C"], [62, "#F9C74F"], [50, "#FFF3D3"], [40, "#17181b"], [13, "#e9c99b"]];   // the board and its coloured floor
function drawDeep() {
  const ratio = Math.min(2, devicePixelRatio), w = deep.clientWidth, h = deep.clientHeight;
  if (!w) return;
  if (deep.width !== Math.round(w * ratio) || deep.height !== Math.round(h * ratio)) { deep.width = Math.round(w * ratio); deep.height = Math.round(h * ratio); }
  const all = between(TRACKS[shown.move].deep, 3, shown.moment), scale = Math.min(h / 430, w / 330);
  // The feet stay on the board: the model measures from the hips, so the standing ankle is the anchor.
  const feet = shown.move === "leg" ? [all[27][1] > all[28][1] ? 27 : 28] : [27, 28], anchor = [0, 1, 2].map((k) => feet.reduce((sum, i) => sum + all[i][k], 0) / feet.length);
  const sin = Math.sin(shown.turn), cos = Math.cos(shown.turn), TIP = 0.2;
  const spot = ([x, y, z]) => {
    const across = x * cos + z * sin, away = z * cos - x * sin, near = 1 / (1 + away / 900);
    return [w / 2 + across * scale * near, h * 0.86 + (y * 0.98 - away * TIP) * scale * near, away, near];
  };
  ink.setTransform(ratio, 0, 0, ratio, 0, 0);
  ink.clearRect(0, 0, w, h);
  for (const [radius, colour] of RINGS) {
    ink.fillStyle = colour; ink.beginPath();
    for (let a = 0; a < 6.3; a += 0.1) ink.lineTo(...spot([Math.cos(a) * radius, 14, Math.sin(a) * radius]).slice(0, 2));
    ink.fill();
  }
  const at = all.map((point) => spot(point.map((v, k) => v - anchor[k]))), parts = [];
  SETS.forEach(([id, , line, dot, lines, , first], n) => {
    if (shown.hidden.has(id)) return;
    for (const [a, b] of lines) { const p = at[first + a], q = at[first + b]; parts.push([(p[2] + q[2]) / 2, p, q, n ? 2 : a < 11 ? 1.5 : 6, !n && TORSO.includes(a) && TORSO.includes(b) ? "#F9C74F" : line]); }
    for (let i = 0; i < COUNT[n]; i++) parts.push([at[first + i][2] - 2, at[first + i], null, n ? 2.2 : i < 11 ? 2.2 : 5.5, dot]);
  });
  ink.lineCap = "round";
  for (const [, p, q, size, colour] of parts.sort((a, b) => b[0] - a[0])) {
    ink.beginPath();
    if (q) { ink.lineWidth = size * p[3]; ink.strokeStyle = colour; ink.moveTo(p[0], p[1]); ink.lineTo(q[0], q[1]); ink.stroke(); }
    else { ink.arc(p[0], p[1], size * p[3], 0, 7); ink.fillStyle = colour; ink.fill(); ink.lineWidth = 1.2; ink.strokeStyle = "#fff"; ink.stroke(); }
  }
}
deep.addEventListener("pointerdown", (e) => { shown.drag = e.clientX; deep.setPointerCapture(e.pointerId); });
deep.addEventListener("pointermove", (e) => { if (shown.drag !== null) { shown.turn += (e.clientX - shown.drag) * 0.01; shown.drag = e.clientX; if (calm) drawDeep(); } });
for (const type of ["pointerup", "pointercancel"]) deep.addEventListener(type, () => (shown.drag = null));

const film = $("person"), moved = $("moved");
const playFilms = () => { if (!calm && shown.seen) for (const video of [film, moved]) video.play().catch(() => {}); };
function pickMove(id) {
  const { game, reads, most, line, peak, name } = MOVES[id];
  shown.move = id;
  press("[data-move]", (b) => b.dataset.move === id);
  film.poster = `assets/person/move-${id}.webp`; film.src = `assets/person/move-${id}.mp4`;
  film.setAttribute("aria-label", `A woman on the balance board: ${name.toLowerCase()}`);
  moved.poster = `assets/games/${game[0]}.webp`; moved.src = `assets/games/${game[0]}.mp4`;
  $("moved-name").textContent = game[1]; $("r-name").textContent = reads;
  $("r-line").style.cssText = line ? `left:${(line / most) * 100}%` : "display:none";
  if (calm) shown.turn = 0.6;
  follow(peak); drawDeep(); playFilms();   // the still picture is the peak of the movement
}
$("moves").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) pickMove(b.dataset.move); });
if (!calm) {
  const show = (seconds) => follow(((seconds / FILM) * MOMENTS) % MOMENTS);
  // The points move with the picture that is really on screen, where the browser says which one it is.
  const each = film.requestVideoFrameCallback ? (time, frame) => { show(frame.mediaTime); film.requestVideoFrameCallback(each); } : () => { if (!film.paused && film.currentTime) show(film.currentTime); requestAnimationFrame(each); };
  film.requestVideoFrameCallback ? film.requestVideoFrameCallback(each) : requestAnimationFrame(each);
  let last = performance.now();
  requestAnimationFrame(function tick(time) {
    if (shown.seen) { if (shown.drag === null) { const dt = Math.min(0.05, (time - last) / 1000); shown.swing += dt; shown.turn += Math.cos(shown.swing * 0.5) * dt * 0.45; } drawDeep(); }
    last = time;
    requestAnimationFrame(tick);
  });
}
pickMove("lean");
new IntersectionObserver(([e]) => { shown.seen = e.isIntersecting; if (shown.seen) { drawDeep(); playFilms(); } else { film.pause(); moved.pause(); } }, { threshold: 0.15 }).observe($("track"));
addEventListener("resize", drawDeep);
const EYE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';
$("track-layers").innerHTML = [["picture", "Webcam picture", "#F3722C", ""], ...SETS.map(([id, name, colour], n) => [id, name, colour, `${COUNT[n]} points`])].map(([id, name, colour, count]) => `<li><button type="button" data-set="${id}" aria-pressed="true" aria-label="Show ${name}">${EYE}</button><i style="background:${colour}"></i>${name}<b>${count}</b></li>`).join("");
$("track-layers").addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button) return;
  const id = button.dataset.set, on = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", on);
  shown.hidden[on ? "delete" : "add"](id);
  if (id === "picture") film.style.opacity = on ? "" : 0;
  else $("points").querySelector(`[data-set=${id}]`).style.display = on ? "" : "none";
  drawDeep();
});
const askPoint = touch ? "Touch a dot to see its name" : "Point at a dot to see its name";
$("point-name").textContent = askPoint;
// The nearest point answers, so small dots stay easy to reach.
$("points").addEventListener("pointermove", (e) => {
  const box = $("points").getBoundingClientRect(), x = ((e.clientX - box.left) / box.width) * WIDE, y = ((e.clientY - box.top) / box.height) * HIGH;
  let best = null, near = 30;
  $("points").querySelectorAll("circle").forEach((c) => {
    c.classList.remove("near");
    const d = Math.hypot(c.cx.baseVal.value - x, c.cy.baseVal.value - y);
    if (d < near && c.parentNode.style.display !== "none") { near = d; best = c; }
  });
  best?.classList.add("near");
  $("point-name").textContent = best ? best.dataset.name : askPoint;
});

/* ---------- Colours of the eight visits, from the first to the last ---------- */
const COLOURS = ["#F94144", "#F3722C", "#F8961E", "#F9844A", "#F9C74F", "#A5D27F", "#4CC9A4", "#6CB4D0"];

/* ---------- Live board: recorded visits, or the visitor's own tilt ---------- */
const SAMPLE_S = 30 / 133;      // the board sends about 4.5 readings a second
const SPEED = 2;                // recordings are played twice as fast
const BASELINE = { front: 9.8, right: 9.6, rear: 10.4, left: 10.1 };  // cm to the floor when level (board_simulator.py)
const SENSORS = [["front", -90, "#43AA8B"], ["right", 0, "#F94144"], ["rear", 90, "#F3722C"], ["left", 180, "#6CB4D0"]];
const REACH = 8.5;              // largest tilt a visitor can give, in cm

const at = (deg, r) => [r * Math.cos((deg * Math.PI) / 180), r * Math.sin((deg * Math.PI) / 180)];
$("arcs").innerHTML = SENSORS.map(([id, deg, colour]) => {
  const [x1, y1] = at(deg - 41, 16.6), [x2, y2] = at(deg + 41, 16.6), [tx, ty] = at(deg, 16.6);
  return `<path class="arc" stroke="${colour}" d="M${x1} ${y1}A16.6 16.6 0 0 1 ${x2} ${y2}"/><text id="cm-${id}" x="${tx}" y="${ty}"></text>`;
}).join("");

const win = $("live"), canvas = $("board-live");
export const tilt = { ml: 0, ap: 0 };
const live = { mode: "visit", visit: 0, view: "angle", paused: calm, points: [], clock: 0, target: [0, 0], speed: [0, 0], since: 0, layers: { path: true, shape: true, beams: true, board: true, floor: true } };
const say = (text) => ($("hint").textContent = text);
const onScore = (stars) => { if (live.mode === "you") say(stars === 1 ? "1 star. Keep going!" : `${stars} stars`); };

$("swatches").innerHTML = visits.map((v, i) => `<button type="button" data-visit="${i}" style="--c:${COLOURS[i]}" aria-label="Visit ${i + 1}" title="Visit ${i + 1}">${i + 1}</button>`).join("");

function show(mode, visit = live.visit) {
  Object.assign(live, { mode, visit, points: [], clock: 0, target: [0, 0], since: 0 });
  const you = mode === "you";
  win.classList.toggle("you", you);
  $("doc").textContent = `Visit ${visit + 1}`;
  $("ellipse").style.fill = you ? "" : COLOURS[visit];
  press("[data-mode]", (b) => b.dataset.mode === mode);
  press("[data-visit]", (b) => !you && +b.dataset.visit === visit);
  say(you ? `${touch ? "Drag" : "Move over"} the board, roll the ball to the star` : `Visit ${visit + 1}: score ${visits[visit].score} out of 100`);
  if (you) setView("angle");
  if (calm && !you) { live.points = visits[visit].pts; [tilt.ml, tilt.ap] = live.points[40]; }
  pause(calm && !you);
  drawMap();
}
function setView(view) { live.view = view; press("[data-view]", (b) => b.dataset.view === view); }
function pause(on) {
  live.paused = on;
  $("play").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${on ? '<path d="M7 4v16l13-8Z"/>' : '<path d="M8 5v14M16 5v14"/>'}</svg>`;
  $("play").title = on ? "Play" : "Pause";
  $("play").setAttribute("aria-label", $("play").title);
}

function drawMap() {
  const { points, layers } = live;
  const ellipse = points.length > 7 ? predictionEllipse(points) : null;
  placeEllipse($("ellipse"), layers.shape ? ellipse : null);
  win.classList.toggle("over-shape", Boolean(ellipse && layers.shape));
  $("area").textContent = ellipse ? Math.round(ellipse.area) : 0;
  $("trace").setAttribute("d", layers.path ? smoothPath(points) : "");
  $("wave-ml").setAttribute("d", smoothPath(points.map(([ml], i) => [i, ml])));
  $("wave-ap").setAttribute("d", smoothPath(points.map(([, ap], i) => [i, ap])));
  // Same signs as the firmware: a side that leans down gets closer to the floor.
  const cm = { front: -tilt.ap / 2, rear: tilt.ap / 2, left: tilt.ml / 2, right: -tilt.ml / 2 };
  for (const [id] of SENSORS) $(`cm-${id}`).textContent = (BASELINE[id] + cm[id]).toFixed(1);
}

function stepLive(dt) {
  if (live.paused) return;
  if (live.mode === "you") {
    for (const [axis, key] of [[0, "ml"], [1, "ap"]]) {
      live.speed[axis] += ((live.target[axis] - tilt[key]) * 60 - live.speed[axis] * 9) * dt;
      tilt[key] += live.speed[axis] * dt;
    }
    live.since += dt;
    if (live.since >= SAMPLE_S) { live.since = 0; live.points = [...live.points, [tilt.ml, tilt.ap]].slice(-133); drawMap(); }
  } else {
    const points = visits[live.visit].pts;
    live.clock += (dt * SPEED) / SAMPLE_S;
    if (live.clock > points.length + 26) live.clock = 0;  // hold the finished shape, then start again
    const i = Math.min(points.length - 1, Math.floor(live.clock)), next = points[Math.min(points.length - 1, i + 1)], f = Math.min(1, live.clock - i);
    tilt.ml = points[i][0] + (next[0] - points[i][0]) * f;
    tilt.ap = points[i][1] + (next[1] - points[i][1]) * f;
    if (live.points.length !== i + 1) { live.points = points.slice(0, i + 1); drawMap(); }
  }
  $("dot").setAttribute("cx", tilt.ml); $("dot").setAttribute("cy", -tilt.ap);
}

win.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  const { mode, visit, view, layer } = button.dataset;
  if (mode) show(mode);
  else if (visit) show("visit", +visit);
  else if (view) setView(view);
  else if (layer) { live.layers[layer] = !live.layers[layer]; button.setAttribute("aria-pressed", live.layers[layer]); drawMap(); }
  else if (button.id === "play") pause(!live.paused);
});
function lean(event) {
  const box = canvas.getBoundingClientRect();
  const x = ((event.clientX - box.left) / box.width - 0.5) * 2.6, y = ((event.clientY - box.top) / box.height - 0.5) * 2.6 * (box.height / box.width) * 1.5;
  const length = Math.max(1, Math.hypot(x, y));
  live.target = [(x / length) * REACH, (-y / length) * REACH];
}
canvas.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && live.mode !== "you") show("you"); if (live.mode === "you") { canvas.setPointerCapture(e.pointerId); lean(e); } });
canvas.addEventListener("pointermove", (e) => { if (live.mode === "you") lean(e); });
for (const type of ["pointerleave", "pointercancel", "pointerup"]) canvas.addEventListener(type, (e) => { if (type !== "pointerup" || e.pointerType !== "mouse") live.target = [0, 0]; });
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
canvas.addEventListener("keydown", (e) => { const to = ARROWS[e.key]; if (to && live.mode === "you") { e.preventDefault(); live.target = to.map((v) => v * REACH * 0.7); } });
canvas.addEventListener("keyup", (e) => { if (ARROWS[e.key]) live.target = [0, 0]; });
show("visit", 0);

/* ---------- The eight visits side by side, at one scale ---------- */
$("visit-row").innerHTML = visits.map((v, i) => `<button type="button" data-replay="${i}" style="background:${COLOURS[i]}" aria-label="Replay visit ${i + 1}: score ${v.score}, sway area ${v.area} square centimetres"><i>Visit ${i + 1}</i><svg viewBox="-11.5 -11.5 23 23" aria-hidden="true"><circle r="11"/><ellipse/><path pathLength="1" d="${smoothPath(v.pts)}"/></svg><b>${v.score}</b><span>${v.area} cm²</span></button>`).join("");
$("visit-row").querySelectorAll("ellipse").forEach((e, i) => placeEllipse(e, predictionEllipse(visits[i].pts)));
$("visit-row").addEventListener("click", (event) => {
  const tile = event.target.closest("button");
  if (!tile) return;
  show("visit", +tile.dataset.replay);
  win.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
});
new IntersectionObserver((entries, watch) => entries.forEach((e) => { if (e.isIntersecting) { $("visit-row").classList.add("drawn"); watch.disconnect(); } }), { threshold: 0.3 }).observe($("visit-row"));

/* ---------- The PDF report, page by page (assets/sample-report.pdf) ---------- */
const SHEETS = [
  ["Summary", "The score in a ring, and what it is made of", "Four sway measures, with the change since the last visit", "A short reading in plain words"],
  ["Progress", "The score at each visit, from 54 to 83", "The sway area and speed, visit after visit", "Each of the four tests, and how much the eyes matter"],
  ["The whole visit", "All four tests side by side", "Eyes open or closed, stable or unstable board", "How much the sway grows from one test to the next"],
  ["The sway in detail", "The path of the board and its 95% shape", "A heat map of where the patient spent the time", "The direction and the distance of the lean"],
  ["Every number", "Board and MediaPipe measures", "Romberg quotient, eyes closed against open", "Advice, limits and a place to sign"],
];
$("thumbs").innerHTML = SHEETS.map(([name], i) => `<button type="button" data-sheet="${i}" aria-label="Page ${i + 1}: ${name}"><img src="assets/img/report-${i + 1}.webp" width="1241" height="1754" loading="lazy" alt="">${i + 1}</button>`).join("");
function openSheet(i) {
  const [name, ...points] = SHEETS[i];
  $("sheet").src = `assets/img/report-${i + 1}.webp`;
  $("sheet").alt = `Page ${i + 1} of the report. ${points.join(". ")}.`;
  $("sheet-name").textContent = name;
  $("sheet-list").innerHTML = points.map((point) => `<li>${point}</li>`).join("");
  [...$("thumbs").children].forEach((b, n) => b.setAttribute("aria-pressed", n === i));
}
$("thumbs").addEventListener("click", (event) => { const b = event.target.closest("button"); if (b) openSheet(+b.dataset.sheet); });
openSheet(1);

/* ---------- Balance score (clinical_status.py: 0.6 board, 0.4 posture, follow-up below 65) ---------- */
function mixScore() {
  const board = +$("r-board").value, posture = +$("r-cam").value, score = Math.round(0.6 * board + 0.4 * posture);
  $("s-board").textContent = board; $("s-cam").textContent = posture; $("s-all").textContent = score;
  $("ring").style.strokeDasharray = `${score} 100`;
  $("ring").style.stroke = score < 65 ? "#F8961E" : "#43AA8B";
  $("s-text").textContent = score < 65 ? "Below 65, a follow-up is suggested" : "At or above the follow-up limit of 65";
}
$("r-board").addEventListener("input", mixScore); $("r-cam").addEventListener("input", mixScore);
mixScore();

/* ---------- One lean moves the person, the board and the game ---------- */
const MOST = 0.9, FRAMES = 33, FRAME = [396, 614], ACROSS = 7;   // person/lean.webp: 33 pictures, from one side to the other
const STARS = [0.55, -0.5, 0.2, -0.68, 0.7, -0.15, -0.6, 0.4];
export const leanTilt = { ml: 0, ap: 0 };
const now = { lean: 0, speed: 0, goal: 0, held: 0, star: 0, stars: 0, touched: -1e9, seen: false };
const SCENE = { w: 1200, y: 330, r: 62 };
// A narrow screen cuts the sides of the scene, so the flight stays inside the part that shows.
const flight = (lean) => { const { clientWidth: w, clientHeight: h } = $("sky"); return SCENE.w / 2 + (lean / MOST) * (Math.min(SCENE.w / 2, (500 * w) / (h || 1)) - 135); };
const starX = () => flight(STARS[now.star % STARS.length]).toFixed(1);
// The scene of the app's Weight shift game (WorldBackdrop, AirBalloon and Star in frontend/src/pages/rehabilitation/game).
const cloud = (x, y, size, seen) => `<g transform="translate(${x} ${y}) scale(${size})" fill="#fff" opacity="${seen}"><rect x="-120" y="-10" width="240" height="56" rx="28"/><circle cx="-46" cy="-14" r="46"/><circle cx="28" cy="-30" r="62"/><circle cx="82" cy="2" r="36"/></g>`;
$("sky").innerHTML = `<svg viewBox="0 0 1200 1000" preserveAspectRatio="xMidYMax slice" role="img" aria-label="Weight shift game: a hot-air balloon that flies to a star"><defs><linearGradient id="sky-light" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0F9DBF"/><stop offset=".45" stop-color="#5FD0D3"/><stop offset=".8" stop-color="#D9F6DE"/><stop offset="1" stop-color="#FFF0C2"/></linearGradient></defs>
<path fill="url(#sky-light)" d="M0 0H1200V1000H0Z"/><circle cx="1000" cy="150" r="130" fill="#FFF7D6" opacity=".35"/><circle cx="1000" cy="150" r="72" fill="#FFE27A"/>${cloud(200, 170, 1.1, 0.9)}${cloud(640, 110, 0.6, 0.7)}${cloud(90, 640, 0.9, 0.75)}${cloud(1090, 610, 1, 0.85)}
<g transform="translate(-200)"><path d="M0 860 Q260 730 520 830 T1040 810 T1600 830 V1000 H0 Z" fill="#6CC9A1"/><path d="M0 920 Q320 800 700 900 T1600 880 V1000 H0 Z" fill="#2FA98A"/><path fill="#1F8C77" d="M300 885l34-90 34 90ZM360 895l26-70 26 70ZM1250 890l36-100 36 100Z"/></g>
<g id="sky-star"><circle r="104" fill="#fff" opacity=".45"/><circle r="104" fill="none" stroke="#FFD23F" stroke-width="9"/><path transform="scale(1.15)" d="M0-40 11.8-16.2 38-12.4 19 6.2 23.5 32.4 0 20-23.5 32.4-19 6.2-38-12.4-11.8-16.2Z" fill="#FFD23F" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><circle id="sky-ring" r="121" fill="none" stroke="#36D07F" stroke-width="15" pathLength="100" stroke-dasharray="0 200" transform="rotate(-90)"/></g>
<g id="sky-balloon"><g transform="scale(2.1)"><path d="M-12 28.8-8 44.8M12 28.8 8 44.8" stroke="#8A5A3C" stroke-width="3"/><rect x="-10.4" y="44" width="20.8" height="13.6" rx="3.2" fill="#A8683C"/><path d="M0-40A40 40 0 0 1 40 0C40 18 16 24.8 12.8 32.8H-12.8C-16 24.8-40 18-40 0A40 40 0 0 1 0-40Z" fill="#FF5D5D"/><path d="M0-40C24.8-28 24.8 16 7.2 32.8H-7.2C-24.8 16-24.8-28 0-40Z" fill="#FFD23F"/><path d="M0-40C9.6-24 9.6 16 2.8 32.8H-2.8C-9.6 16-9.6-24 0-40Z" fill="#FF5D5D"/><ellipse cx="-22" cy="-16.8" rx="4.8" ry="9.6" fill="#fff" opacity=".5" transform="rotate(30 -22 -16.8)"/></g></g></svg>`;

const pictures = new Image(), pen = $("lean-person").getContext("2d");
const BODY = SETS[0][4].filter(([a, b]) => a > 10 && b > 10);
function drawPerson() {
  if (!pictures.naturalWidth) return;
  const spot = ((now.lean / MOST + 1) / 2) * (FRAMES - 1), first = Math.min(FRAMES - 2, Math.floor(spot)), [w, h] = FRAME;
  // Two neighbouring pictures are blended, so the lean has no steps.
  [[first, 1], [first + 1, spot - first]].forEach(([i, seen]) => { pen.globalAlpha = seen; pen.drawImage(pictures, (i % ACROSS) * w, Math.floor(i / ACROSS) * h, w, h, 0, 0, w, h); });
  pen.globalAlpha = 1;
  const at = placed("body", now.lean).map(([x, y]) => [(x * 1.536 - 440) * 0.6, y * 1.536 * 0.6]);
  pen.lineWidth = 3.4; pen.lineCap = "round";
  for (const [a, b] of BODY) { pen.strokeStyle = TORSO.includes(a) && TORSO.includes(b) ? "#F9C74F" : "#90BE6D"; pen.beginPath(); pen.moveTo(...at[a]); pen.lineTo(...at[b]); pen.stroke(); }
  pen.lineWidth = 1.4; pen.strokeStyle = "#fff"; pen.fillStyle = "#43AA8B";
  at.forEach(([x, y], i) => { if (i && i < 7) return; pen.beginPath(); pen.arc(x, y, 4.2, 0, 7); pen.fill(); pen.stroke(); });
}
function drawLean() {
  leanTilt.ml = (now.lean / MOST) * 7.4;
  drawPerson();
  $("l-trunk").textContent = `${Math.abs(trunkLean(inWebcam(placed("body", now.lean), 1000, 667))).toFixed(1)}°`;
  $("l-left").textContent = (BASELINE.left + leanTilt.ml / 2).toFixed(1);
  $("l-right").textContent = (BASELINE.right - leanTilt.ml / 2).toFixed(1);
  $("sky-balloon").setAttribute("transform", `translate(${flight(now.lean).toFixed(1)} ${(SCENE.y + 40 + Math.sin(performance.now() / 700) * (calm ? 0 : 7)).toFixed(1)}) rotate(${(now.speed * 9).toFixed(1)})`);
  $("sky-star").setAttribute("transform", `translate(${starX()} ${SCENE.y + 50})`);
  $("sky-ring").setAttribute("stroke-dasharray", `${now.held * 100} 200`);
}
function stepLean(dt) {
  const alone = performance.now() - now.touched > 4000;
  if (alone && !calm) now.goal = STARS[now.star % STARS.length];   // nobody is steering: the balloon goes to the star by itself
  now.speed += ((now.goal - now.lean) * (alone ? 9 : 60) - now.speed * (alone ? 5.4 : 14)) * dt;
  now.lean = Math.max(-MOST, Math.min(MOST, now.lean + now.speed * dt));
  if (alone || !now.slider) $("r-lean").value = Math.round(now.lean * 100);
  const near = Math.abs(now.lean - STARS[now.star % STARS.length]) < 0.11;
  now.held = Math.max(0, now.held + (near ? dt / 1.1 : -dt * 1.5));
  if (now.held >= 1) {
    now.held = 0; now.star++; now.stars++;
    $("l-stars").textContent = `${now.stars} star${now.stars > 1 ? "s" : ""}`;
    if (!calm) $("sky-star").animate([{ opacity: 0 }, { opacity: 1 }], 350);
  }
  drawLean();
}
const steer = (goal, slider = false) => { now.slider = slider; now.goal = Math.max(-MOST, Math.min(MOST, goal)); now.touched = performance.now(); };
$("r-lean").addEventListener("input", () => steer($("r-lean").value / 100, true));
document.querySelectorAll("#together figure").forEach((panel) => {
  // Each picture is a whole slider: its left edge is a full lean to the left.
  const follow = (e) => { const box = panel.getBoundingClientRect(); steer(((e.clientX - box.left) / box.width - 0.5) * 2); };
  panel.addEventListener("pointermove", follow);
  panel.addEventListener("pointerdown", follow);
});
pictures.onload = drawLean;
new IntersectionObserver(([e], watch) => { if (e.isIntersecting) { pictures.src = "assets/person/lean.webp"; watch.disconnect(); } }, { rootMargin: "900px" }).observe($("together"));
new IntersectionObserver(([e]) => (now.seen = e.isIntersecting)).observe($("together"));
let lastLean = performance.now();
requestAnimationFrame(function tick(time) {
  const dt = Math.min(0.05, (time - lastLean) / 1000);
  lastLean = time;
  if (now.seen) stepLean(dt);
  requestAnimationFrame(tick);
});
drawLean();

/* ---------- The photos, the circuit and the drawing open large ---------- */
document.querySelectorAll("[data-zoom]").forEach((button) => {
  const picture = button.querySelector("img");
  button.title = "See it larger";
  button.addEventListener("click", () => { $("zoom-img").src = picture.src; $("zoom-img").alt = picture.alt; $("zoom").showModal(); });
});
$("zoom").addEventListener("click", () => $("zoom").close());

/* ---------- Parts of the board ---------- */
const PARTS = [
  ["plate", "#C9A878", "Board", "A wooden plate, 395 mm wide, with a grip for the feet."],
  ["dome", "#111", "Dome", "Lets the board rock in every direction."],
  ["sensor", "#2F7FE0", "Four sensors", "Front, rear, left and right. When a side leans down, its distance to the floor gets shorter."],
  ["esp32", "#16264d", "ESP32", "Reads the four sensors and sends them to the app by USB or Wi-Fi."],
  ["foam", "#7d8c96", "Foam", "Holds the dome and softens the movement for the first tests."],
  ["ring", "#C98F4E", "Wooden ring", "Keeps the board steady. It comes off for the harder tests."],
];
const picked = { part: null };
$("parts").innerHTML = PARTS.map(([id, colour, name, text]) => `<button type="button" data-part="${id}" aria-pressed="false" style="--c:${colour}"><i></i><b>${name}</b><span>${text}</span></button>`).join("");
$("parts").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  picked.part = picked.part === button.dataset.part ? null : button.dataset.part;
  [...$("parts").children].forEach((b) => b.setAttribute("aria-pressed", b.dataset.part === picked.part));
});

/* ---------- 3D, loaded after the page: the pictures stay if it cannot start ---------- */
try {
  const { startBoards } = await import("./board3d.js");
  await startBoards({ canvas, tilt, onFrame: stepLive, openCanvas: $("board-open"), leanCanvas: $("board-lean"), leanTilt, slider: $("open"), picked, calm, live, onScore, colours: Object.fromEntries(SENSORS.map(([id, , c]) => [id, c])) });
} catch (error) {
  console.warn("3D board not available", error);
  canvas.style.display = $("board-open").style.display = $("board-lean").style.display = document.querySelector(".exploded .slider").style.display = "none";
  let last = performance.now();
  requestAnimationFrame(function tick(now) { stepLive(Math.min(0.05, (now - last) / 1000)); last = now; requestAnimationFrame(tick); });
}
