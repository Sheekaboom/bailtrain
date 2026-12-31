import test from "node:test";
import assert from "node:assert/strict";
import forge from "node-forge";
import { readTicket, stationCode, ticketQuery } from "../site/js/ticket-data.js";
import wallet from "../netlify/functions/wallet.mjs";

const read = (query) => readTicket(new URLSearchParams(query), "2026-12-31");

test("links from the original site still work", () => {
  const ticket = read("name=Dave+Smith&depart_date=2021-09-21&return_date=0001-01-01");
  assert.equal(ticket.name, "Dave Smith");
  assert.equal(ticket.depart, "2021-09-21");
  assert.equal(`${ticket.from} ${ticket.fromCode} ${ticket.to} ${ticket.toCode}`, "Somewhere SWH Nowhere NWH");
});

test("missing or silly values fall back", () => {
  const ticket = read("depart_date=2026-02-31");
  assert.equal(ticket.name, "John Doe");
  assert.equal(ticket.depart, "2026-12-31");
  assert.equal([...read(`name=${"🚂".repeat(50)}`).name].length, 28);
});

test("a ticket survives a round trip through its own link", () => {
  const ticket = read("name=Zoë&from=Trivia & wings&to=My couch&notes=100% sick = sad");
  assert.deepEqual(read(ticketQuery(ticket)), ticket);
});

test("station codes are three letters", () => {
  assert.equal(stationCode("Dinner"), "DNR");
  assert.equal(stationCode("Bo"), "BOX");
  assert.equal(stationCode("東京"), "???");
});

function fakeSigner() {
  const keys = forge.pki.rsa.generateKeyPair(2048);
  const cert = forge.pki.createCertificate();
  cert.publicKey = keys.publicKey;
  cert.serialNumber = "01";
  cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);
  const name = [
    { type: "0.9.2342.19200300.100.1.1", value: "pass.com.bailtrain.ticket" },
    { name: "commonName", value: "Pass Type ID: pass.com.bailtrain.ticket" },
    { name: "organizationalUnitName", value: "TEAM123456" },
  ];
  cert.setSubject(name);
  cert.setIssuer(name);
  cert.sign(keys.privateKey, forge.md.sha256.create());
  return { cert: forge.pki.certificateToPem(cert), key: forge.pki.privateKeyToPem(keys.privateKey) };
}

const passUrl = "https://bailtrain.com/api/wallet/bailtrain.pkpass?name=Dave&from=Dinner&notes=I+sat+down";

test("the wallet function says so when it is not set up", async () => {
  delete process.env.WALLET_CERT;
  delete process.env.WALLET_KEY;
  assert.equal((await wallet(new Request(passUrl))).status, 503);
  assert.deepEqual(await (await wallet(new Request(passUrl + "&check"))).json(), { ready: false });
});

test("the wallet function returns a train boarding pass", async () => {
  const { cert, key } = fakeSigner();
  process.env.WALLET_CERT = cert.replace(/\r?\n/g, "\\n");
  process.env.WALLET_KEY = key;
  assert.deepEqual(await (await wallet(new Request(passUrl + "&check"))).json(), { ready: true });
  const response = await wallet(new Request(passUrl));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "application/vnd.apple.pkpass");
  const zip = Buffer.from(await response.arrayBuffer());
  if (process.env.PASS_OUT) (await import("node:fs")).writeFileSync(process.env.PASS_OUT, zip);
  const text = zip.toString("latin1");
  for (const part of ["pass.json", "manifest.json", "signature", "icon.png", "PKTransitTypeTrain", "TEAM123456", "pass.com.bailtrain.ticket", '"DNR"']) {
    assert.ok(text.includes(part), `missing ${part}`);
  }
});
