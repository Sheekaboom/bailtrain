import { PKPass } from "passkit-generator";
import forge from "node-forge";
import { images, wwdr } from "./assets.mjs";
import { ticketLink } from "../../site/js/ticket-data.js";

// Hosting dashboards sometimes turn line breaks into a literal \n
const pem = (text) => text.replace(/\\n/g, "\n").trim();

// Apple writes the pass type and team into the certificate itself, so nobody has to configure them
export function readCertificate(text) {
  const { subject } = forge.pki.certificateFromPem(pem(text));
  const passTypeIdentifier = subject.getField({ type: "0.9.2342.19200300.100.1.1" })?.value;
  const teamIdentifier = subject.getField("OU")?.value;
  if (!passTypeIdentifier?.startsWith("pass.") || !teamIdentifier) {
    throw new Error("WALLET_CERT is not a Pass Type ID certificate");
  }
  return { passTypeIdentifier, teamIdentifier };
}

export function buildPass(ticket, origin, { cert, key }) {
  const link = ticketLink(ticket, origin);
  const pass = new PKPass(
    Object.fromEntries(Object.entries(images).map(([name, data]) => [name, Buffer.from(data, "base64")])),
    { wwdr, signerCert: pem(cert), signerKey: pem(key) },
    {
      ...readCertificate(cert),
      serialNumber: `${ticket.number}-${ticket.depart}`,
      organizationName: "BailTrain",
      description: `One-way BailTrain ticket for ${ticket.name}`,
      logoText: "BailTrain",
      backgroundColor: "rgb(255, 179, 206)",
      foregroundColor: "rgb(10, 46, 38)",
      labelColor: "rgb(52, 80, 74)",
    },
  );

  pass.type = "boardingPass";
  pass.transitType = "PKTransitTypeTrain";
  pass.headerFields.push({ key: "seat", label: "Seat", value: ticket.seat });
  pass.primaryFields.push(
    { key: "from", label: ticket.from, value: ticket.fromCode },
    { key: "to", label: ticket.to, value: ticket.toCode },
  );
  pass.auxiliaryFields.push(
    { key: "depart", label: "Depart", value: ticket.depart },
    { key: "return", label: "Return", value: ticket.return },
    { key: "payment", label: "Payment", value: "Friendship" },
  );
  pass.secondaryFields.push({ key: "name", label: "Name", value: ticket.name });
  pass.backFields.push(
    { key: "notes", label: "Notes", value: ticket.notes || "N/A" },
    { key: "number", label: "Ticket #", value: ticket.number },
    { key: "cost", label: "Cost", value: "10.00 N/A" },
    { key: "blank", label: "This space", value: "Intentionally left blank." },
    { key: "link", label: "View ticket", value: link },
  );
  pass.setBarcodes({ format: "PKBarcodeFormatQR", message: link, messageEncoding: "iso-8859-1" });
  return pass.getAsBuffer();
}
