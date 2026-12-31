// The "Add to Apple Wallet" button only appears once the signing files are set up (see README).
export default { enabled: Boolean(process.env.WALLET_CERT && process.env.WALLET_KEY) };
