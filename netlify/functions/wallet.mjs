import { buildPass } from "../wallet/pass.mjs";
import { readTicket } from "../../site/js/ticket-data.js";

export default async function wallet(request) {
  const { WALLET_CERT: cert, WALLET_KEY: key } = process.env;
  if (!cert || !key) return new Response("Apple Wallet is not set up for this site yet.", { status: 503 });

  const url = new URL(request.url);
  try {
    const body = buildPass(readTicket(url.searchParams), url.origin, { cert, key });
    return new Response(body, {
      headers: {
        "Content-Type": "application/vnd.apple.pkpass",
        "Content-Disposition": 'attachment; filename="bailtrain.pkpass"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Could not make the pass:", error);
    return new Response("The Wallet pass could not be made. Go back and save the ticket as a picture instead.", { status: 500 });
  }
}

export const config = { path: "/api/wallet/bailtrain.pkpass", method: "GET" };
