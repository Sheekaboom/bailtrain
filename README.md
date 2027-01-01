[![Netlify Status](https://api.netlify.com/api/v1/badges/802b61a9-4927-4917-852e-3fd89868d867/deploy-status)](https://app.netlify.com/sites/friendly-boyd-694961/deploys)

# Bailtrain
This is the repository for [bailtrain.com](https://bailtrain.com) providing a fun way to heckle friends who may be a bit flaky.

## Working on it
Needs Node 22.

    npm install
    npm start        # preview the site
    npm test

Everything in `site` is served exactly as it is. There is no build step.

- `site/index.html` is the order form, `site/ticket/index.html` shows the finished ticket.
- `site/classic` is the original 2021 site, kept as it was. The gear menu links to it.
- `site/js/ticket-data.js` turns a link into a ticket. Nothing is stored: the link is the ticket.
- `site/js/draw-ticket.js` draws the picture people save.
- `site/js/settings.js` is the gear menu. To add a theme, list it there and give it colors in `site/css/site.css`.
- `site/js/crash.js` is the train wreck on the front page. `EVERY` sets how often a train arrives and `limit` how many wrecks stay. The physics come from [matter.js](https://brm.io/matter-js/), kept in `site/js/matter.js`.
- `site/js/home.js` has the list of suggested excuses. Add more.
- `art` has the original logo and ticket artwork.

## Apple Wallet
The "Add to Apple Wallet" button stays hidden until the site can sign passes, because iPhones refuse unsigned ones.
Signing needs a paid [Apple Developer Program](https://developer.apple.com/programs/) membership.

1. Run `npm run wallet:request`. It makes a private key and a certificate request in a `bailtrain-wallet` folder in your home folder. Never commit or share the key.
2. In [Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list/passTypeId), register a Pass Type ID such as `pass.com.bailtrain.ticket`.
3. Create a Pass Type ID Certificate for it, upload `bailtrain.certSigningRequest`, and download the `.cer` file.
4. Run `npm run wallet:request -- path/to/pass.cer`.
5. Add the two environment variables it names, `WALLET_CERT` and `WALLET_KEY`, in Netlify. Then redeploy.

The certificate expires, so repeat this when Apple warns you. Passes already in people's wallets keep working.

Apple asks sites to use its official "Add to Apple Wallet" badge. Download it from Apple and swap it in for the text button in `site/ticket/index.html`.
