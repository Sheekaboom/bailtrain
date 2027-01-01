// The end of the line. Trains race down a steep track across the bottom of the
// ticket, run out of rail and land on the pile at Nowhere. The wreckage can be
// grabbed and thrown.
import { palette } from "./palette.js";

const { Bodies, Body, Composite, Constraint, Engine, Events, Query, Sleeping } = window.Matter;

let INK, PAPER, SMOKE;
const PAINT = [{}, {}, {}, {}];
function readColors() {
  const now = palette();
  ({ INK, PAPER, SMOKE } = now);
  Object.assign(PAINT[0], { body: PAPER, trim: now.STAMP, glass: now.PAGE });
  Object.assign(PAINT[1], { body: now.PALE, trim: INK, glass: PAPER });
  Object.assign(PAINT[2], { body: now.DARK, trim: now.PALE, glass: now.PAGE });
  Object.assign(PAINT[3], { body: now.STAMP, trim: PAPER, glass: now.PALE });
}
const STEP = 1000 / 60;
const GRAVITY = 0.001 * STEP * STEP; // how much a falling car speeds up each step
const random = (low, high) => low + Math.random() * (high - low);

const canvas = document.getElementById("crash");
const c = canvas.getContext("2d");
const yard = document.getElementById("yard");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

const SLOPE = (32 * Math.PI) / 180;
const EVERY = 4500; // a new train this often, in milliseconds

let engine, W, H, ratio, car, end, yardTop, ground, limit;
let cars = [], loose = [], couplings = [], smoke = [];
let shake = 0, sent = 0, held = null, running = false, visible = true, before = 0;

// The track is a straight line that ends at "end"
const trackAt = (x) => end.y - (end.x - x) * Math.tan(SLOPE);

function build() {
  const page = document.body.getBoundingClientRect();
  const place = (element) => {
    const box = element.getBoundingClientRect();
    return { left: box.left - page.left, top: box.top - page.top, bottom: box.bottom - page.top, width: box.width };
  };
  const ticket = place(document.querySelector(".ticket"));
  const button = place(document.querySelector(".stub button"));
  const pile = place(yard);

  W = page.width;
  const w = Math.max(74, Math.min(124, W / 5));
  car = { w, h: w * 0.42, gap: w * 0.09 };
  // Pass just under the button, then snap partway across the ticket
  const across = ticket.width * 0.35;
  end = { x: ticket.left + across, y: button.bottom + car.h * 1.3 + 10 + across * Math.tan(SLOPE) };

  // Cover only the part of the page the trains use
  const top = Math.max(0, Math.min(trackAt(0) - 140, pile.top - 420));
  end.y -= top;
  yardTop = pile.top - top;
  H = pile.bottom - top;
  ground = H - 10;
  ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.style.top = `${top}px`;
  canvas.style.height = `${H}px`;
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  // Enough wrecks to fill under half the yard. Past that, the oldest go.
  limit = Math.max(10, Math.min(28, Math.floor((W * (H - yardTop) * 0.42) / (car.w * car.h))));

  engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
  const wall = { isStatic: true, friction: 0.6 };
  Composite.add(engine.world, [
    Bodies.rectangle(W / 2, ground + 100, W * 3, 200, wall),
    // Low walls hold the pile in. Anything thrown over them is gone.
    Bodies.rectangle(W + 100, yardTop + 20 + (H - yardTop) / 2, 200, H - yardTop, wall),
    Bodies.rectangle(-100, yardTop + 20 + (H - yardTop) / 2, 200, H - yardTop, wall),
  ]);
  Events.on(engine, "collisionStart", ({ pairs }) => pairs.forEach(hit));

  cars = []; loose = []; couplings = []; smoke = []; held = null; shake = 0;
  // There have been incidents before
  const wrecks = Math.round(limit * 0.5);
  for (let i = 0; i < wrecks; i++) {
    const wreck = addCar(random(W * 0.45, W - car.w * 0.6), ground - car.h - i * car.h * 1.3, i % 4 === 0, PAINT[i % PAINT.length]);
    Body.setAngle(wreck, random(-1.2, 1.2) + (i % 3 ? 0 : Math.PI));
    wreck.crashed = true;
  }
  for (let i = 0; i < 420; i++) Engine.update(engine, STEP);
  smoke = [];
  shake = 0;
}

function addCar(x, y, nose, paint) {
  const body = Bodies.rectangle(x, y, car.w, car.h, { chamfer: { radius: car.h * 0.14 }, friction: 0.5, frictionAir: 0.002, restitution: 0.15, density: 0.002 });
  Object.assign(body, { nose, paint, wheels: [true, true], size: 1 });
  cars.push(body);
  Composite.add(engine.world, body);
  return body;
}

export function launch() {
  if (cars.some((body) => body.rail && body.position.x < car.w)) return; // wait for the last one to get moving
  const paint = PAINT[sent % PAINT.length];
  sent += 1;

  // Leave the rails just fast enough to reach the pile
  const angle = SLOPE * 0.5;
  const range = Math.max(car.w * 1.2, random(0.74, 0.9) * W - end.x);
  const drop = ground - car.h * 2 - end.y;
  let fast = 3;
  while (fast < 18) {
    const down = Math.sin(angle) * fast;
    const time = (Math.sqrt(down * down + 2 * GRAVITY * drop) - down) / GRAVITY;
    if (Math.cos(angle) * fast * time >= range) break;
    fast += 0.1;
  }
  const train = { speed: fast * 0.6, fast, angle };

  let ahead = null;
  const start = -(end.x + car.w * 0.7) / Math.cos(SLOPE);
  for (let i = 0; i < 3; i++) {
    const body = addCar(0, 0, i === 0, paint);
    body.rail = { train, along: start - i * (car.w + car.gap) };
    body.collisionFilter.mask = 0;
    setOnRail(body);
    if (ahead) {
      const link = Constraint.create({ bodyA: ahead, bodyB: body, pointA: turned(-car.w / 2, car.h * 0.2), pointB: turned(car.w / 2, car.h * 0.2), length: car.gap, stiffness: 0.25, damping: 0.1 });
      couplings.push(link);
      Composite.add(engine.world, link);
    }
    ahead = body;
  }

  // Clear the oldest wrecks so there is always room
  const staying = cars.filter((body) => !body.leaving);
  staying.filter((body) => !body.rail && body !== held?.body)
    .slice(0, Math.max(0, staying.length - limit))
    .forEach((body) => { body.leaving = true; });
  cars.forEach((body) => Sleeping.set(body, false));
  run();
}

const turned = (x, y) => ({ x: x * Math.cos(SLOPE) - y * Math.sin(SLOPE), y: x * Math.sin(SLOPE) + y * Math.cos(SLOPE) });

// "along" is the distance from the break, so it counts up to zero
function setOnRail(body) {
  const lift = turned(body.rail.along, -car.h / 2);
  Body.setAngle(body, SLOPE);
  Body.setPosition(body, { x: end.x + lift.x, y: end.y + lift.y });
}

function puff(x, y, amount, size) {
  for (let i = 0; i < amount && smoke.length < 90; i++) {
    smoke.push({ x, y, dx: random(-1.6, 1.6), dy: random(-1.9, -0.2), r: random(0.4, 1) * size, life: 1 });
  }
}

function hit({ bodyA, bodyB, collision }) {
  const speed = Math.hypot(bodyA.velocity.x - bodyB.velocity.x, bodyA.velocity.y - bodyB.velocity.y);
  if (speed < 3.2) return;
  const point = collision.supports[0] ?? bodyA.position;
  puff(point.x, point.y, Math.min(9, Math.round(speed)), car.h * 0.32);
  shake = Math.min(7, shake + speed * 0.45);
  for (const body of [bodyA, bodyB]) {
    if (!body.wheels || body.crashed || body.rail) continue;
    body.crashed = true;
    dropWheel(body);
    // The first big hit snaps the couplings
    for (const link of couplings.filter((one) => one.bodyA === body || one.bodyB === body)) Composite.remove(engine.world, link);
    couplings = couplings.filter((one) => one.bodyA !== body && one.bodyB !== body);
  }
}

function dropWheel(body) {
  body.wheels[Math.random() < 0.5 ? 0 : 1] = false;
  // Added after this step, because the engine is busy working out the crash
  loose.push({ from: body });
}

function addLooseWheels() {
  loose = loose.map((item) => {
    if (!item.from) return item;
    const { x, y } = item.from.position;
    const wheel = Bodies.circle(x, y - car.h * 0.7, car.h * 0.17, { friction: 0.6, restitution: 0.5, density: 0.001 });
    Body.setVelocity(wheel, { x: random(-4, 4), y: random(-8, -4) });
    Body.setAngularVelocity(wheel, random(-0.4, 0.4));
    Composite.add(engine.world, wheel);
    return wheel;
  });
  while (loose.length > 10) Composite.remove(engine.world, loose.shift());
}

const offScreen = ({ bounds: { min, max } }) => max.x < 0 || min.x > W || max.y < 0 || min.y > H;

function removeCar(body) {
  Composite.remove(engine.world, body);
  cars.splice(cars.indexOf(body), 1);
  for (const link of couplings.filter((one) => one.bodyA === body || one.bodyB === body)) Composite.remove(engine.world, link);
  couplings = couplings.filter((one) => one.bodyA !== body && one.bodyB !== body);
}

function step() {
  const trains = new Set(cars.filter((body) => body.rail).map((body) => body.rail.train));
  for (const train of trains) train.speed = Math.min(train.fast, train.speed * 1.012);
  for (const body of cars) {
    if (!body.rail) continue;
    const { train } = body.rail;
    body.rail.along += train.speed;
    setOnRail(body);
    if (body.rail.along > -car.w * 0.1) {
      body.rail = null;
      body.collisionFilter.mask = 0xffffffff;
      Body.setVelocity(body, { x: Math.cos(train.angle) * train.speed, y: Math.sin(train.angle) * train.speed });
      Body.setAngularVelocity(body, random(-0.04, 0.03));
      puff(end.x, end.y, 4, car.h * 0.2);
    } else {
      Body.setVelocity(body, { x: 0, y: -GRAVITY });
      Body.setAngularVelocity(body, 0);
    }
  }
  Engine.update(engine, STEP);
  addLooseWheels();

  for (const body of cars) if (body.leaving) body.size -= 0.05;
  for (const body of cars) {
    // More than halfway over the side of the screen: let it go
    const over = body.position.x > W ? 1 : body.position.x < 0 ? -1 : 0;
    if (!over || body.rail || body === held?.body) continue;
    body.collisionFilter.mask = 0;
    Body.setVelocity(body, { x: over * Math.max(6, Math.abs(body.velocity.x)), y: body.velocity.y });
  }
  for (const body of [...cars]) {
    if (!body.rail && body !== held?.body && (body.size <= 0 || offScreen(body))) removeCar(body);
  }
  loose = loose.filter((wheel) => {
    if (!offScreen(wheel)) return true;
    Composite.remove(engine.world, wheel);
    return false;
  });
  for (const s of smoke) { s.x += s.dx; s.y += s.dy; s.dx *= 0.96; s.r *= 1.015; s.life -= 0.022; }
  smoke = smoke.filter((s) => s.life > 0);
  shake = shake < 0.2 ? 0 : shake * 0.86;
}

// --- drawing

function line(points, width = 3, colour = INK) {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.stroke();
}

function drawTrack() {
  // Trestle legs
  const apart = W < 700 ? 74 : 132;
  for (let x = end.x - 22; x > -40; x -= apart) {
    const top = trackAt(x) + 8;
    line([[x, top], [x - 9, ground]], 4);
    line([[x + 12, top + 8], [x + 21, ground]], 4);
    for (let y = top + 34; y < ground - 30; y += 62) line([[x - 4, y], [x + 16, y + 30]], 2);
  }
  // From here on, x runs along the track and the break is at zero
  c.save();
  c.translate(end.x, end.y);
  c.rotate(SLOPE);
  const far = -(end.x + 40) / Math.cos(SLOPE);
  c.fillStyle = INK;
  for (let x = -16; x > far; x -= 19) c.fillRect(x - 5, 2, 10, 8);
  for (const [x, y, angle] of [[8, 16, 0.9], [24, 34, 1.9]]) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.fillRect(-6, -3, 13, 7);
    c.restore();
  }
  // Rails, bent where they snapped
  line([[far, 2], [-26, 2], [-6, -2], [9, -12]], 4);
  line([[-22, 9], [2, 13], [10, 25]], 3);
  c.restore();
}

function drawSign() {
  const x = W - Math.min(W * 0.2, 130), y = yardTop + car.h * 0.9;
  c.font = `${Math.round(car.h * 0.62)}px Anton, Impact, sans-serif`;
  const wide = c.measureText("NOWHERE").width + 26, tall = car.h * 0.95;
  line([[x - wide * 0.3, y], [x - wide * 0.3, ground]], 5);
  line([[x + wide * 0.3, y], [x + wide * 0.3, ground]], 5);
  c.fillStyle = PAPER;
  c.fillRect(x - wide / 2, y - tall / 2, wide, tall);
  c.strokeStyle = INK;
  c.lineWidth = 3;
  c.strokeRect(x - wide / 2, y - tall / 2, wide, tall);
  c.fillStyle = INK;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText("NOWHERE", x, y + 2);
}

function drawWheel(x, y, r) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = INK;
  c.fill();
  c.strokeStyle = PAPER;
  c.lineWidth = Math.max(1.5, r * 0.22);
  c.beginPath();
  c.arc(x, y, r * 0.62, 0, Math.PI * 2);
  c.moveTo(x - r * 0.6, y);
  c.lineTo(x + r * 0.6, y);
  c.stroke();
}

function drawCar(body) {
  const { w, h } = car, { paint } = body;
  c.save();
  c.translate(body.position.x, body.position.y);
  c.rotate(body.angle);
  c.scale(body.size, body.size);
  const top = -h / 2, floor = h * 0.34, left = -w / 2, right = w / 2;
  c.beginPath();
  if (body.nose) {
    c.moveTo(left + 4, top);
    c.lineTo(right - w * 0.3, top);
    c.quadraticCurveTo(right - w * 0.06, top + h * 0.12, right, floor - 3);
    c.lineTo(right - 3, floor);
    c.lineTo(left, floor);
    c.lineTo(left, top + 4);
    c.closePath();
  } else {
    c.roundRect(left, top, w, floor - top, 4);
  }
  c.fillStyle = paint.body;
  c.fill();
  c.save();
  c.clip();
  c.fillStyle = paint.trim;
  c.fillRect(left, floor - h * 0.2, w, h * 0.1);
  c.restore();
  c.strokeStyle = INK;
  c.lineWidth = 2.5;
  c.stroke();
  // Windows
  c.fillStyle = paint.glass;
  c.lineWidth = 1.5;
  const panes = body.nose ? 3 : 4, pane = w * 0.15;
  for (let i = 0; i < panes; i++) {
    c.beginPath();
    c.rect(left + w * 0.09 + i * w * 0.22, top + h * 0.16, pane, h * 0.27);
    c.fill();
    c.stroke();
  }
  if (body.nose) {
    c.beginPath();
    c.moveTo(right - w * 0.24, top + h * 0.16);
    c.quadraticCurveTo(right - w * 0.12, top + h * 0.24, right - w * 0.07, top + h * 0.43);
    c.lineTo(right - w * 0.24, top + h * 0.43);
    c.closePath();
    c.fill();
    c.stroke();
  }
  if (body.wheels[0]) drawWheel(left + w * 0.22, h / 2 - h * 0.15, h * 0.15);
  if (body.wheels[1]) drawWheel(right - w * 0.22, h / 2 - h * 0.15, h * 0.15);
  c.restore();
}

function draw() {
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, W, H);
  if (!still) c.translate(random(-shake, shake), random(-shake, shake));
  drawSign();
  drawTrack();
  line([[-20, ground + 2], [W + 20, ground + 2]], 4);
  for (const { bodyA, bodyB, pointA, pointB } of couplings) {
    line([[bodyA.position.x + pointA.x, bodyA.position.y + pointA.y], [bodyB.position.x + pointB.x, bodyB.position.y + pointB.y]], 4);
  }
  for (const body of cars) drawCar(body);
  for (const wheel of loose) {
    if (!wheel.position) continue;
    c.save();
    c.translate(wheel.position.x, wheel.position.y);
    c.rotate(wheel.angle);
    drawWheel(0, 0, wheel.circleRadius);
    c.restore();
  }
  for (const s of smoke) {
    c.globalAlpha = s.life * 0.85;
    c.fillStyle = SMOKE;
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

// Rests when nothing is moving or the scene is scrolled away
function run() {
  if (running || !visible) return;
  running = true;
  before = performance.now();
  requestAnimationFrame(frame);
}

function frame(now) {
  let behind = Math.min(now - before, 60);
  while (behind >= STEP - 0.5) { step(); behind -= STEP; before = now - Math.max(behind, 0); }
  draw();
  const busy = held || smoke.length || shake || cars.some((body) => !body.isSleeping || body.leaving) || loose.some((wheel) => !wheel.isSleeping);
  running = Boolean(busy && visible);
  if (running) requestAnimationFrame(frame);
}

// --- grabbing

function at(event) {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

const under = (point, reach = 0) => {
  const free = cars.filter((body) => !body.rail && !body.leaving);
  return Query.point(free, point).at(-1)
    ?? (reach ? Query.region(free, { min: { x: point.x - reach, y: point.y - reach }, max: { x: point.x + reach, y: point.y + reach } }).at(-1) : undefined);
};

// A finger on a train moves the train. Anywhere else it scrolls the page as usual.
yard.addEventListener("touchstart", (event) => {
  if (event.touches.length === 1 && under(at(event.touches[0]), 6)) event.preventDefault();
}, { passive: false });

let grabbed = false;
yard.addEventListener("pointerdown", (event) => {
  grabbed = false;
  if (held || event.button) return;
  const point = at(event);
  const body = under(point, event.pointerType === "touch" ? 6 : 0);
  if (!body) return;
  grabbed = true;
  yard.setPointerCapture(event.pointerId);
  cars.forEach((one) => Sleeping.set(one, false));
  const link = Constraint.create({ pointA: point, bodyB: body, pointB: { x: point.x - body.position.x, y: point.y - body.position.y }, length: 0, stiffness: 0.12, damping: 0.08 });
  Composite.add(engine.world, link);
  held = { body, link, id: event.pointerId, trail: [{ ...point, time: event.timeStamp }] };
  yard.classList.add("holding");
  run();
});
yard.addEventListener("pointermove", (event) => {
  const point = at(event);
  if (held?.id === event.pointerId) {
    held.link.pointA = { x: point.x, y: Math.min(ground - 8, point.y) };
    // Slow phones bundle several finger movements into one event
    const moves = event.getCoalescedEvents?.() ?? [];
    for (const move of moves.length ? moves : [event]) held.trail.push({ ...at(move), time: move.timeStamp });
    held.trail = held.trail.filter(({ time }) => event.timeStamp - time < 90);
  } else if (event.pointerType === "mouse") {
    yard.classList.toggle("over", Boolean(under(point)));
  }
});
function release(event) {
  if (held?.id !== event.pointerId) return;
  Composite.remove(engine.world, held.link);
  // Let go with the speed of the finger, so a flick is a proper throw
  const [first, last] = [held.trail[0], held.trail.at(-1)];
  if (event.type === "pointerup" && last.time > first.time && event.timeStamp - last.time < 100) {
    const pace = STEP / Math.max(last.time - first.time, STEP);
    const x = (last.x - first.x) * pace, y = (last.y - first.y) * pace;
    const slow = Math.min(1, 45 / Math.max(Math.hypot(x, y), 1));
    Body.setVelocity(held.body, { x: x * slow, y: y * slow });
  }
  held = null;
  yard.classList.remove("holding");
}
yard.addEventListener("pointerup", release);
yard.addEventListener("pointercancel", release);
yard.addEventListener("click", () => { if (!grabbed) launch(); });

// --- opening

readColors();
build();
draw();
document.fonts.load("20px Anton").then(draw).catch(() => {});

addEventListener("themechange", () => { readColors(); draw(); });

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) run();
}).observe(canvas);

let shape = "";
const measure = () => `${Math.round(document.body.clientWidth)} ${Math.round(yard.offsetTop)} ${yard.offsetHeight}`;
shape = measure();
new ResizeObserver(() => {
  if (shape === measure()) return;
  shape = measure();
  build();
  draw();
  run();
}).observe(document.querySelector("main"));

// Trains keep coming for as long as anyone is watching
if (!still) {
  setTimeout(launch, 500);
  setInterval(() => { if (visible && !document.hidden) launch(); }, EVERY);
}
