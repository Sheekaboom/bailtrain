import { readTicket, ticketLink, ticketQuery } from "./ticket-data.js";
import { drawBack, drawFront, loadFonts } from "./draw-ticket.js";

const $ = (id) => document.getElementById(id);
const ticket = readTicket(new URLSearchParams(location.search));
const link = ticketLink(ticket, location.origin);
const status = (text) => { $("status").textContent = text; };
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
  $("front").src = URL.createObjectURL(front);
  $("front").alt = `BailTrain ticket ${ticket.number}. Name: ${ticket.name}. From: ${ticket.from}. To: ${ticket.to}. `
    + `Depart: ${ticket.depart}. Return: ${ticket.return}. Seat: ${ticket.seat}. Notes: ${ticket.notes || "N/A"}. Payment type: friendship.`;
  $("save").disabled = false;

  drawBack(canvas);
  $("back").src = URL.createObjectURL(await toBlob(canvas));
}

show().catch(() => status("The ticket could not be drawn. Reload the page to try again."));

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

$("flip").addEventListener("click", () => {
  const showBack = $("back").hidden;
  $("back").hidden = !showBack;
  $("front").hidden = showBack;
  $("flip").setAttribute("aria-pressed", String(showBack));
});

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
