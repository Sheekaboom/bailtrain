// Draws the ticket on a canvas. The page shows this exact picture, so what you
// see is what gets saved.
import qrcode from "./qrcode.js";
import { palette } from "./palette.js";

const WIDTH = 1080, HEIGHT = 1720;
let PAGE, PALE, PAPER, INK, STAMP, QUIET;
const BIG = 'Anton, Impact, "Arial Narrow", sans-serif';
const SMALL = "Overpass, Arial, sans-serif";
const L = 40, R = 1040, T = 40, B = 1680, TEAR = 1270;

export async function loadFonts(text = "") {
  const faces = ["60px Anton", "400 30px Overpass"];
  await Promise.all(faces.map((face) => document.fonts.load(face, `Aa0${text}`))).catch(() => {});
}

function start(canvas) {
  ({ PAGE, PALE, PAPER, INK, STAMP, QUIET } = palette());
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const c = canvas.getContext("2d");
  c.fillStyle = PAGE;
  c.fillRect(0, 0, WIDTH, HEIGHT);
  c.textBaseline = "alphabetic";
  return c;
}

function box(c, x, y, w, h, fill) {
  c.fillStyle = fill;
  c.fillRect(x, y, w, h);
}

function rule(c, x1, y1, x2, y2, width = 4) {
  c.strokeStyle = INK;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
}

function label(c, text, x, y, size = 30) {
  c.font = `400 ${size}px ${SMALL}`;
  c.fillStyle = INK;
  c.fillText(text, x, y);
}

// Big text shrinks until it fits its space
function big(c, text, x, y, size, room) {
  c.fillStyle = INK;
  do c.font = `${size}px ${BIG}`; while (c.measureText(text).width > room && --size > 20);
  c.fillText(text, x, y);
}

function wrap(c, text, room) {
  const lines = [""];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    const next = lines[last] ? `${lines[last]} ${word}` : word;
    if (c.measureText(next).width <= room) { lines[last] = next; continue; }
    if (lines[last]) lines.push("");
    // A word too long for the line gets broken across lines
    for (const ch of word) {
      if (c.measureText(lines.at(-1) + ch).width > room) lines.push("");
      lines[lines.length - 1] += ch;
    }
  }
  return lines;
}

function paragraph(c, text, x, y, room, height) {
  let size = 68, lines;
  do {
    size -= 2;
    c.font = `${size}px ${BIG}`;
    lines = wrap(c, text, room);
  } while (lines.length * size * 1.25 > height && size > 24);
  c.fillStyle = INK;
  lines.forEach((line, i) => c.fillText(line, x, y + size + i * size * 1.25));
}

function mark(c, x, y, size) {
  c.fillStyle = INK;
  c.font = `${size}px ${BIG}`;
  c.fillText("B", x, y);
  c.fillText("T", x + c.measureText("B").width + size * 0.03, y - size * 0.22);
}

function qr(c, text, x, y, size) {
  const code = qrcode(0, "L");
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  const quiet = 4;
  const cell = Math.floor(size / (n + quiet * 2));
  const inset = Math.floor((size - cell * n) / 2);
  // Always black on white, whatever the theme, so it scans
  box(c, x, y, size, size, "#fff");
  c.fillStyle = "#000";
  for (let row = 0; row < n; row++)
    for (let col = 0; col < n; col++)
      if (code.isDark(row, col)) c.fillRect(x + inset + col * cell, y + inset + row * cell, cell, cell);
}

function stamp(c, x, y) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.12);
  c.globalAlpha = 0.88;
  c.strokeStyle = c.fillStyle = STAMP;
  c.lineWidth = 8;
  c.strokeRect(-195, -58, 390, 116);
  c.font = `78px ${BIG}`;
  c.textAlign = "center";
  c.fillText("NO RETURN", 0, 31);
  c.restore();
}

function edges(c) {
  c.strokeStyle = INK;
  c.lineWidth = 4;
  c.strokeRect(L, T, R - L, B - T);
  c.setLineDash([20, 16]);
  rule(c, L + 34, TEAR, R - 30, TEAR);
  c.setLineDash([]);
  for (const [x, from, to] of [[L, -Math.PI / 2, Math.PI / 2], [R, Math.PI / 2, Math.PI * 1.5]]) {
    c.fillStyle = PAGE;
    c.beginPath();
    c.arc(x, TEAR, 26, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.arc(x, TEAR, 26, from, to);
    c.stroke();
  }
}

export function drawFront(canvas, ticket, link, stamped = true) {
  const c = start(canvas);
  const up = (text) => text.toUpperCase();

  box(c, L, T, 1000, 120, PALE);
  box(c, L, 160, 1000, 610, PAPER);
  box(c, L, 770, 1000, 230, PALE);
  box(c, L, 1000, 1000, 80, PAPER);
  box(c, L, 1080, 1000, B - 1080, PALE);
  for (const y of [160, 770, 1000, 1080]) rule(c, L, y, R, y);

  mark(c, 70, 138, 84);
  label(c, "Depart", 250, 118);
  big(c, ticket.depart, 352, 122, 60, 270);
  label(c, "Return", 640, 118);
  big(c, ticket.return, 744, 122, 60, 270);

  label(c, "Name", 70, 208);
  big(c, up(ticket.name), 70, 330, 124, 940);
  label(c, "From", 70, 386);
  big(c, `${up(ticket.from)} (${ticket.fromCode})`, 70, 482, 92, 940);
  label(c, "To", 70, 538);
  big(c, `${up(ticket.to)} (${ticket.toCode})`, 70, 634, 92, 940);
  label(c, "Seat #", 70, 726);
  big(c, ticket.seat, 170, 734, 60, 200);
  label(c, "Ticket #", 440, 726);
  big(c, ticket.number, 566, 734, 60, 440);

  label(c, "Notes", 70, 816);
  paragraph(c, ticket.notes ? up(ticket.notes) : "N/A", 70, 824, 940, 164);

  label(c, "Payment type", 70, 1051);
  big(c, "FRIENDSHIP", 268, 1062, 58, 500);

  rule(c, 230, 1080, 230, TEAR - 4, 2);
  label(c, "Cost", 70, 1122);
  big(c, "10.00", 70, 1184, 54, 150);
  big(c, "N/A", 70, 1248, 54, 150);
  label(c, "This space has been", 258, 1130, 28);
  label(c, "intentionally left blank.", 258, 1166, 28);
  label(c, "unreadable text unreadable text unreadable text and on and on and on", 258, 1254, 11);
  if (stamped) stamp(c, 806, 1176);

  label(c, "Name", 70, 1340);
  big(c, up(ticket.name), 70, 1420, 72, 560);
  label(c, "From", 70, 1478);
  big(c, ticket.fromCode, 70, 1552, 68, 200);
  label(c, "To", 300, 1478);
  big(c, ticket.toCode, 300, 1552, 68, 200);
  label(c, "Seat #", 530, 1478);
  big(c, ticket.seat, 530, 1552, 68, 130);
  label(c, "Depart", 70, 1610);
  big(c, ticket.depart, 172, 1616, 52, 250);
  label(c, "Usually you should read this, but here it is a waste of time...", 70, 1660, 16);
  qr(c, link, 680, 1318, 330);

  edges(c);
}

// The stamp by itself, so the page can bring it down on the ticket
export function drawStamp(canvas) {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  stamp(canvas.getContext("2d"), 806, 1176);
}

export function drawBack(canvas) {
  const c = start(canvas);
  box(c, L, T, 1000, B - T, PAPER);
  c.textAlign = "center";
  label(c, "Intentionally left blank.", WIDTH / 2, 700, 40);
  c.textAlign = "left";
  c.save();
  c.translate(100, 1180);
  c.rotate(-Math.PI / 2);
  c.font = `400 36px ${SMALL}`;
  c.fillStyle = QUIET;
  c.fillText("Security Strip 900203940209402934", 0, 0);
  c.restore();
  edges(c);
}
