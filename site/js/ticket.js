import { readTicket, ticketLink, ticketQuery } from "./ticket-data.js";
import { drawBack, drawFront, drawStamp, loadFonts } from "./draw-ticket.js";

const $ = (id) => document.getElementById(id);
const ticket = readTicket(new URLSearchParams(location.search));
const link = ticketLink(ticket, location.origin);
const status = (text) => { $("status").textContent = text; };
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const onPhone = matchMedia("(pointer: coarse)").matches;

const slug = ticket.name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "passenger";
const fileName = `bailtrain-${slug}.png`;
let file;

const toBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No image"))), "image/png");
});

async function show() {
  await loadFonts(ticket.name + ticket.from + ticket.to + ticket.notes);
  const canvas = document.createElement("canvas");

  drawFront(canvas, ticket, link);
  const front = await toBlob(canvas);
  file = new File([front], fileName, { type: "image/png" });
  $("front").alt = `BailTrain ticket ${ticket.number}. Name: ${ticket.name}. From: ${ticket.from}. To: ${ticket.to}. `
    + `Depart: ${ticket.depart}. Return: ${ticket.return}. Seat: ${ticket.seat}. Notes: ${ticket.notes || "N/A"}. Payment type: friendship.`;
  $("save").disabled = false;

  drawBack(canvas);
  $("back").src = URL.createObjectURL(await toBlob(canvas));

  const stamped = URL.createObjectURL(front);
  if (still) {
    $("front").src = stamped;
    $("card").classList.add("ready");
    return;
  }

  // Print the ticket, then stamp it. The page ends up showing the finished
  // picture, so pressing and holding it saves the same thing as the button.
  drawFront(canvas, ticket, link, false);
  $("front").src = URL.createObjectURL(await toBlob(canvas));
  drawStamp(canvas);
  $("stamp").src = URL.createObjectURL(await toBlob(canvas));
  await Promise.all([$("front").decode(), $("stamp").decode()]);
  $("card").classList.add("printing");
  await finished($("card"));
  $("stamp").hidden = false;
  await finished($("stamp"));
  $("front").src = stamped;
  await $("front").decode();
  $("stamp").hidden = true;
  $("card").classList.replace("printing", "ready");
}

const finished = (element) => Promise.allSettled(element.getAnimations().map((animation) => animation.finished));

// A new theme means new ticket stock, so draw it again without the ceremony
async function repaint() {
  const canvas = document.createElement("canvas");
  drawFront(canvas, ticket, link);
  const front = await toBlob(canvas);
  drawBack(canvas);
  const back = await toBlob(canvas);
  file = new File([front], fileName, { type: "image/png" });
  for (const [id, blob] of [["front", front], ["back", back]]) {
    const old = $(id).src;
    $(id).src = URL.createObjectURL(blob);
    URL.revokeObjectURL(old);
  }
}

const failed = () => status("The ticket could not be drawn. Reload the page to try again.");
let drawing = show().catch(failed);
addEventListener("themechange", () => { drawing = drawing.then(repaint).catch(failed); });

// Opens the phone's share sheet. False means it isn't available, so do something else.
async function share(data) {
  if (!onPhone || !navigator.canShare?.(data)) return false;
  try {
    await navigator.share(data);
  } catch (error) {
    if (error.name !== "AbortError") return false;
  }
  return true;
}

// The share sheet can save straight to Photos or into a message. Computers get a normal download.
$("save").addEventListener("click", async () => {
  if (await share({ files: [file] })) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = fileName;
  a.click();
  status("Ticket saved to your downloads.");
});

$("send").addEventListener("click", async () => {
  if (await share({ title: "Your BailTrain ticket", url: link })) return;
  try {
    await navigator.clipboard.writeText(link);
    status("Link copied.");
  } catch {
    status("The link could not be copied. Copy it from the address bar instead.");
  }
});

function flip() {
  const showBack = $("card").classList.toggle("flipped");
  $("front").setAttribute("aria-hidden", String(showBack));
  $("back").setAttribute("aria-hidden", String(!showBack));
  $("flip").setAttribute("aria-pressed", String(showBack));
}
$("flip").addEventListener("click", flip);
$("card").addEventListener("click", flip);

// The ticket leans toward the mouse
if (!still && matchMedia("(hover: hover)").matches) {
  const card = $("card");
  card.addEventListener("pointermove", (event) => {
    const box = card.parentElement.getBoundingClientRect();
    card.style.setProperty("--lean-y", `${((event.clientX - box.left) / box.width - 0.5) * 14}deg`);
    card.style.setProperty("--lean-x", `${(0.5 - (event.clientY - box.top) / box.height) * 10}deg`);
  });
  card.addEventListener("pointerleave", () => {
    card.style.removeProperty("--lean-x");
    card.style.removeProperty("--lean-y");
  });
}

$("print").addEventListener("click", () => window.print());

// Only Apple devices can open a Wallet pass, and only once the site can sign them
if (/iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)) {
  const wallet = $("wallet");
  fetch(`${wallet.pathname}?check`)
    .then((response) => response.json())
    .then(({ ready }) => {
      if (!ready) return;
      wallet.search = ticketQuery(ticket);
      wallet.hidden = false;
    })
    .catch(() => {});
}
