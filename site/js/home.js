import { localDate } from "./ticket-data.js";

// The train wreck is decoration: tickets still work if it can't run
let launch = () => {};
import("./crash.js").then((crash) => { launch = crash.launch; }).catch(() => { document.querySelector(".railway").hidden = true; });

const excuses = [
  "My plant is going through something",
  "I said maybe, which legally means no",
  "My phone died. It is fine now, but I was shaken",
  "I sat down",
  "Traffic was bad, I assume. I did not check",
  "I am five minutes away (from deciding not to come)",
  "I already put on the soft pants",
  "My horoscope was vague but discouraging",
  "The dog looked at me",
  "I thought it was next week and I am sticking with that",
  "I have an early morning in three days",
  "I got hungry, then full, then tired",
  "I am between moods",
  "It looked like it might drizzle",
  "I would have, but then I did not",
];

const date = document.getElementById("depart_date");
if (!date.value) date.value = localDate();

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const notes = document.getElementById("notes");
let last = -1;
document.getElementById("suggest").addEventListener("click", () => {
  let pick;
  do pick = Math.floor(Math.random() * excuses.length); while (pick === last);
  last = pick;
  flap(excuses[pick]);
});
notes.addEventListener("input", () => { settle = null; });

// Letters flick over one by one, like a station departure board
let settle = null;
function flap(text) {
  if (still) { notes.value = text; return; }
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const started = performance.now();
  const mine = settle = () => { notes.value = text; settle = null; };
  requestAnimationFrame(function step(now) {
    if (settle !== mine) return;
    const done = Math.floor(((now - started) / 700) * text.length);
    if (done >= text.length) return mine();
    notes.value = [...text].map((ch, i) => (i < done || ch === " " ? ch : letters[Math.floor(Math.random() * 26)])).join("");
    requestAnimationFrame(step);
  });
}

const form = document.querySelector("form");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (document.body.classList.contains("departing")) return;
  settle?.();
  // Keep empty boxes out of the link
  for (const field of form.elements) if (field.name && !field.value.trim()) field.disabled = true;
  if (still) return form.submit();
  // Tear off the stub and send one more train over the edge
  launch();
  document.body.classList.add("departing");
  setTimeout(() => form.submit(), 750);
});
window.addEventListener("pageshow", () => {
  document.body.classList.remove("departing");
  for (const field of form.elements) field.disabled = false;
});
