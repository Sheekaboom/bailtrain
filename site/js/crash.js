// The end of the line. Trains run off a broken track onto the pile at Nowhere.
// Tap to send another one, or grab the wreckage and throw it.

const { Bodies, Body, Composite, Constraint, Engine, Events, Query, Sleeping } = window.Matter;

const INK = "#000", PAPER = "#FFFFFA", PALE = "#D7E8F9", RED = "#B3261E", PAGE = "#8FB3C5";
const PAINT = [
  { body: PAPER, trim: RED, glass: PAGE },
  { body: PALE, trim: INK, glass: PAPER },
  { body: "#22343D", trim: PALE, glass: PAGE },
  { body: RED, trim: PAPER, glass: PALE },
];
const STEP = 1000 / 60;
const GRAVITY = 0.001 * STEP * STEP; // how much a falling car speeds up each step
const random = (low, high) => low + Math.random() * (high - low);

const canvas = document.getElementById("crash");
const c = canvas.getContext("2d");
const count = document.getElementById("count");
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

let engine, W, H, sky, ratio, car, track, breakAt, ground, limit;
let cars = [], loose = [], couplings = [], smoke = [];
let shake = 0, sent = 0, held = null, running = false, visible = true, before = 0;

function build() {
  const box = canvas.getBoundingClientRect();
  W = box.width;
  H = box.height;
  sky = -parseFloat(getComputedStyle(canvas).marginTop) || 0; // room to throw things up behind the headline
  ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * ratio);
  canvas.height = Math.round(H * ratio);
  const w = Math.max(74, Math.min(124, W / 5));
  car = { w, h: w * 0.42, gap: w * 0.09 };
  track = sky + car.h + 26;
  breakAt = W * 0.4;
  ground = H - 10;
  limit = W < 500 ? 17 : 24;

  engine = Engine.create({ enableSleeping: true, positionIterations: 10, velocityIterations: 8 });
  const wall = { isStatic: true, friction: 0.6 };
  Composite.add(engine.world, [
    Bodies.rectangle(W / 2, ground + 100, W * 3, 200, wall),
    Bodies.rectangle(W + 100, H / 2 - 1000, 200, H + 3000, wall),
    Bodies.rectangle(-100, track + 40 + (H - track) / 2, 200, H - track, wall),
  ]);
  Events.on(engine, "collisionStart", ({ pairs }) => pairs.forEach(hit));

  cars = []; loose = []; couplings = []; smoke = []; held = null; shake = 0;
  // There have been incidents before
  const wrecks = W < 500 ? 8 : 11;
  for (let i = 0; i < wrecks; i++) {
    const wreck = addCar(random(W * 0.5, W - car.w * 0.6), ground - car.h - i * car.h * 1.3, i % 4 === 0, PAINT[i % PAINT.length]);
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
  if (cars.some((body) => body.rail && body.position.x < car.w * 0.6)) return; // wait for the last one to clear the platform
  const paint = PAINT[sent % PAINT.length];
  const kick = 0.42;
  const drop = ground - car.h * 2 - track;
  const range = random(0.22, 0.42) * W;
  let speed = 2;
  while (speed < 16) {
    const up = kick * speed;
    if ((speed * (up + Math.sqrt(up * up + 2 * GRAVITY * drop))) / GRAVITY >= range) break;
    speed += 0.1;
  }
  speed = Math.max(speed, W / 110);

  let ahead = null;
  for (let i = 0; i < 3; i++) {
    const body = addCar(-car.w * 0.6 - i * (car.w + car.gap), track - car.h / 2, i === 0, paint);
    body.rail = { speed, kick };
    body.collisionFilter.mask = 0;
    if (ahead) {
      const link = Constraint.create({ bodyA: ahead, bodyB: body, pointA: { x: -car.w / 2, y: car.h * 0.2 }, pointB: { x: car.w / 2, y: car.h * 0.2 }, length: car.gap, stiffness: 0.25, damping: 0.1 });
      couplings.push(link);
      Composite.add(engine.world, link);
    }
    ahead = body;
  }
  sent += 1;
  count.textContent = sent === 1 ? "1 train has arrived at Nowhere." : `${sent} trains have arrived at Nowhere.`;
  // Clear the oldest wrecks so there is always room
  const old = cars.filter((body) => !body.rail && !body.leaving && body !== held?.body);
  old.slice(0, Math.max(0, cars.filter((body) => !body.leaving).length - limit)).forEach((body) => { body.leaving = true; });
  cars.forEach((body) => Sleeping.set(body, false));
  start();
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

function step() {
  for (const body of cars) {
    if (!body.rail) continue;
    const { speed, kick } = body.rail;
    if (body.position.x > breakAt - car.w * 0.15) {
      body.rail = null;
      body.collisionFilter.mask = 0xffffffff;
      Body.setVelocity(body, { x: speed, y: -speed * kick });
      Body.setAngularVelocity(body, random(-0.035, 0.05));
      puff(breakAt, track, 4, car.h * 0.2);
    } else {
      Body.setAngle(body, 0);
      Body.setPosition(body, { x: body.position.x, y: track - car.h / 2 });
      Body.setVelocity(body, { x: speed, y: -GRAVITY });
      Body.setAngularVelocity(body, 0);
    }
  }
  Engine.update(engine, STEP);
  addLooseWheels();

  for (const body of cars) if (body.leaving) body.size -= 0.05;
  for (const body of [...cars]) {
    const gone = body.size <= 0 || body.position.y > H + 300 || body.position.x < -car.w * 6 || body.position.y < -3000;
    if (!gone || body === held?.body) continue;
    Composite.remove(engine.world, body);
    cars.splice(cars.indexOf(body), 1);
    for (const link of couplings.filter((one) => one.bodyA === body || one.bodyB === body)) Composite.remove(engine.world, link);
    couplings = couplings.filter((one) => one.bodyA !== body && one.bodyB !== body);
  }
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
  const deck = track + 5;
  // Trestle legs
  for (let x = breakAt - 34; x > -60; x -= 92) {
    line([[x, deck], [x - 13, ground]], 4);
    line([[x + 12, deck], [x + 25, ground]], 4);
    for (let y = deck + 34; y < ground - 20; y += 62) line([[x - 6, y], [x + 18, y + 34]], 2);
  }
  // Sleepers, the last few coming loose
  c.fillStyle = INK;
  for (let x = breakAt - 16; x > -20; x -= 19) c.fillRect(x - 5, track + 2, 10, 8);
  for (const [dx, dy, angle] of [[4, 18, 0.9], [15, 40, 1.9]]) {
    c.save();
    c.translate(breakAt + dx, track + dy);
    c.rotate(angle);
    c.fillRect(-6, -3, 13, 7);
    c.restore();
  }
  // Rails, bent up where they snapped
  line([[-5, track + 2], [breakAt - 26, track + 2], [breakAt - 6, track - 3], [breakAt + 9, track - 14]], 4);
  line([[breakAt - 22, track + 9], [breakAt + 2, track + 13], [breakAt + 10, track + 25]], 3);
}

function drawSign() {
  const x = W - Math.min(W * 0.2, 130), y = Math.max(track + 34, sky + (H - sky) * 0.36);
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
    c.fillStyle = PAPER;
    c.beginPath();
    c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
}

// Rests when nothing is moving or the scene is scrolled away
function start() {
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
canvas.addEventListener("touchstart", (event) => {
  if (event.touches.length === 1 && under(at(event.touches[0]), 6)) event.preventDefault();
}, { passive: false });

let grabbed = false;
canvas.addEventListener("pointerdown", (event) => {
  grabbed = false;
  if (held || event.button) return;
  const point = at(event);
  const body = under(point, event.pointerType === "touch" ? 6 : 0);
  if (!body) return;
  grabbed = true;
  canvas.setPointerCapture(event.pointerId);
  cars.forEach((one) => Sleeping.set(one, false));
  const link = Constraint.create({ pointA: point, bodyB: body, pointB: { x: point.x - body.position.x, y: point.y - body.position.y }, length: 0, stiffness: 0.12, damping: 0.08 });
  Composite.add(engine.world, link);
  held = { body, link, id: event.pointerId };
  canvas.classList.add("holding");
  start();
});
canvas.addEventListener("pointermove", (event) => {
  const point = at(event);
  if (held?.id === event.pointerId) {
    held.link.pointA = { x: Math.max(8, Math.min(W - 8, point.x)), y: Math.max(8, Math.min(ground - 8, point.y)) };
  } else if (event.pointerType === "mouse") {
    canvas.classList.toggle("over", Boolean(under(point)));
  }
});
function release(event) {
  if (held?.id !== event.pointerId) return;
  Composite.remove(engine.world, held.link);
  held = null;
  canvas.classList.remove("holding");
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", release);
canvas.addEventListener("click", () => { if (!grabbed) launch(); });
document.getElementById("another").addEventListener("click", launch);

// --- opening

build();
draw();
document.fonts.load("20px Anton").then(draw).catch(() => {});

new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) start();
}).observe(canvas);

let width = W;
new ResizeObserver(() => {
  const box = canvas.getBoundingClientRect();
  if (Math.abs(box.width - width) < 2 && Math.abs(box.height - H) < 2) return;
  width = box.width;
  build();
  draw();
  start();
}).observe(canvas);

if (!still) setTimeout(launch, 500);
