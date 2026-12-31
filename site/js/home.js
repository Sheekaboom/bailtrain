import { localDate } from "./ticket-data.js";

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

const notes = document.getElementById("notes");
let last = -1;
document.getElementById("suggest").addEventListener("click", () => {
  let pick;
  do pick = Math.floor(Math.random() * excuses.length); while (pick === last);
  last = pick;
  notes.value = excuses[pick];
});

// Keep empty boxes out of the link
const form = document.querySelector("form");
form.addEventListener("submit", () => {
  for (const field of form.elements) if (field.name && !field.value.trim()) field.disabled = true;
});
window.addEventListener("pageshow", () => {
  for (const field of form.elements) field.disabled = false;
});
