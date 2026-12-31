// Apple Wallet setup helper. See "Apple Wallet" in the README.
//   npm run wallet:request             makes a private key and a certificate request for Apple
//   npm run wallet:request -- pass.cer turns Apple's certificate into the text Netlify needs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { X509Certificate, createPrivateKey } from "node:crypto";

const folder = join(homedir(), "bailtrain-wallet"); // outside the repo, so it can't be committed
const keyFile = join(folder, "WALLET_KEY.txt");
const requestFile = join(folder, "bailtrain.certSigningRequest");
const certFile = join(folder, "WALLET_CERT.txt");
const downloaded = process.argv[2];

if (!downloaded) {
  if (existsSync(keyFile)) {
    console.error(`There is already a key in ${folder}. Move it away first if you want a new one.`);
    process.exit(1);
  }
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  execFileSync("openssl", ["req", "-new", "-newkey", "rsa:2048", "-nodes", "-keyout", keyFile, "-out", requestFile, "-subj", "/CN=BailTrain Wallet"], { stdio: "ignore" });
  execFileSync("chmod", ["600", keyFile]);
  console.log(`Upload this file to Apple:\n  ${requestFile}\n\nKeep this one secret:\n  ${keyFile}`);
} else {
  const cert = new X509Certificate(readFileSync(downloaded));
  if (!cert.checkPrivateKey(createPrivateKey(readFileSync(keyFile)))) {
    console.error("That certificate was made from a different request, so it does not match your key.");
    process.exit(1);
  }
  writeFileSync(certFile, cert.toString());
  console.log(`In Netlify, add two environment variables and paste in the contents of these files:\n  WALLET_CERT  ${certFile}\n  WALLET_KEY   ${keyFile}\n\nThen redeploy the site. The certificate runs out on ${cert.validTo}.`);
}
