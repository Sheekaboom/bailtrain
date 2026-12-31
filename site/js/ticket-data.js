// Everything a ticket knows, worked out from the link. Shared by the pages and
// the Apple Wallet function, so the picture and the pass always agree.

export const RETURN_DATE = "0001-01-01"; // they are not coming back

export const LIMITS = { name: 28, from: 32, to: 32, notes: 90 };

function clean(value, limit) {
  const text = String(value ?? "").replace(/[\p{Cc}\s]+/gu, " ").trim();
  return [...text].slice(0, limit).join("");
}

export function localDate(date = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text ?? "")) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// "Dinner" becomes DNR, like a real station code
export function stationCode(place) {
  const known = { SOMEWHERE: "SWH", NOWHERE: "NWH" }[place.toUpperCase()];
  if (known) return known;
  const letters = place.normalize("NFD").toUpperCase().replace(/[^A-Z]/g, "");
  if (!letters) return "???";
  const rest = letters.slice(1);
  const picked = letters[0] + rest.replace(/[AEIOU]/g, "").replace(/(.)\1+/g, "$1") + rest.replace(/[^AEIOU]/g, "");
  return picked.slice(0, 3).padEnd(3, "X");
}

function hash(text) {
  let h = 2166136261;
  for (const ch of text) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}

export function readTicket(params, today = localDate()) {
  const name = clean(params.get("name"), LIMITS.name) || "John Doe";
  const from = clean(params.get("from"), LIMITS.from) || "Somewhere";
  const to = clean(params.get("to"), LIMITS.to) || "Nowhere";
  const notes = clean(params.get("notes"), LIMITS.notes);
  const depart = isDate(params.get("depart_date")) ? params.get("depart_date") : today;

  // The same ticket always gets the same seat and number
  const h = hash([name, from, to, notes, depart].join("|"));
  const seat = `${(h % 40) + 1}${"ABCD"[(h >>> 8) % 4]}`;
  const digits = String(h % 100000000).padStart(8, "0");

  return {
    name, from, to, notes, depart,
    return: RETURN_DATE,
    fromCode: stationCode(from),
    toCode: stationCode(to),
    seat,
    number: `${digits.slice(0, 6)}-${digits.slice(6)}`,
  };
}

export function ticketQuery(ticket) {
  const query = new URLSearchParams({ name: ticket.name, depart_date: ticket.depart, return_date: ticket.return });
  if (ticket.from !== "Somewhere") query.set("from", ticket.from);
  if (ticket.to !== "Nowhere") query.set("to", ticket.to);
  if (ticket.notes) query.set("notes", ticket.notes);
  return query.toString();
}

export function ticketLink(ticket, origin) {
  return `${origin}/ticket/?${ticketQuery(ticket)}`;
}
