// ToggleWear Mini: a small storefront that shows how to use LaunchDarkly
// feature flags and targeting from Node.js (this file) and from JavaScript
// in the browser (static/js/app.js).
//
// What to look for in this file:
//   1. Connecting to LaunchDarkly      -> "Connect to LaunchDarkly" below
//   2. Building a context              -> buildContext()
//   3. Evaluating a flag for a context -> getProducts()

import express from 'express';
import { init } from '@launchdarkly/node-server-sdk';

// The port the site runs on.
const PORT = 3000;

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

// The people you can "shop as". Each one becomes a LaunchDarkly context.
// `role` and `tier` are the attributes the targeting rules look at.
//   role: "shopper", "beta" or "developer"
//   tier: "none", "gold" or "platinum"
const SHOPPERS = [
    { key: 'guest',          name: 'Guest',          role: 'shopper',   tier: 'none',     anonymous: true },
    { key: 'alex-rivera',    name: 'Alex Rivera',    role: 'shopper',   tier: 'gold',     anonymous: false },
    { key: 'diane-whitaker', name: 'Diane Whitaker', role: 'shopper',   tier: 'platinum', anonymous: false },
    { key: 'megan-caldwell', name: 'Megan Caldwell', role: 'beta',      tier: 'none',     anonymous: false },
    { key: 'chris-donovan',  name: 'Chris Donovan',  role: 'developer', tier: 'none',     anonymous: false },
];

// `price` is in whole US dollars.
// `earlyAccess` means the product is part of the "early access drop".
const PRODUCTS = [
    { name: 'ToggleWear Hoodie',  price: 68, image: 'hoodie.webp',     earlyAccess: true },
    { name: 'ToggleWear Tee',     price: 34, image: 'tee.webp',        earlyAccess: true },
    { name: 'Bucket Hat',         price: 34, image: 'bucket-hat.webp', earlyAccess: true },
    { name: 'Checkerboard Socks', price: 18, image: 'socks.webp',      earlyAccess: true },
    { name: 'ToggleWear Cap',     price: 32, image: 'cap.webp',        earlyAccess: false },
    { name: 'Enamel Mug Set',     price: 28, image: 'mugs.webp',       earlyAccess: false },
    { name: 'Sticker Pack',       price: 12, image: 'stickers.webp',   earlyAccess: false },
    { name: 'Canvas Tote',        price: 24, image: 'tote.webp',       earlyAccess: false },
];

// ---------------------------------------------------------------------------
// LaunchDarkly
// ---------------------------------------------------------------------------

// Reads a key from the environment. If the key is missing, this prints a
// message and stops the app.
function readKey(name) {
    if (process.env[name] === undefined) {
        console.error(`${name} is not set. Add it to the .env file, or set it as an environment variable.`);
        process.exit(1);
    }
    return process.env[name];
}

// Read LD_SDK_KEY and LD_CLIENT_KEY from a .env file, if there is one.
// Environment variables work too, and win if both are set.
try {
    process.loadEnvFile();
} catch (error) {
    // There is no .env file. That is fine if the keys are set another way.
}

const sdkKey = readKey('LD_SDK_KEY');
const clientSideId = readKey('LD_CLIENT_KEY');

// Connect to LaunchDarkly. Create one client and share it for the life
// of the app. It keeps a streaming connection open, so flag changes
// arrive within moments and every evaluation uses the latest rules.
const client = init(sdkKey);

// Wait up to 5 seconds for the first set of flag data.
try {
    await client.waitForInitialization({ timeout: 5 });
    console.log('LaunchDarkly SDK successfully initialized!');
} catch (error) {
    console.error('LaunchDarkly SDK failed to initialize. Flags will use fallback values.');
}

// Note: the Node.js SDK can also tell you when a flag changes, with
// client.on('update:flagKey', ...). This app does not need it: the client
// always holds the latest flag data, so each request evaluates the current
// rules. The browser listens for changes instead (see static/js/app.js).

// A context tells LaunchDarkly who a flag is being evaluated for.
// Targeting rules match on its attributes (here: role and tier).
// The browser builds the same context in static/js/app.js.
function buildContext(shopper) {
    return {
        kind: 'user',
        key: shopper.key,
        name: shopper.name,
        anonymous: shopper.anonymous,
        role: shopper.role,
        tier: shopper.tier,
    };
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------

const app = express();

// GET /api/config
// Gives the browser what it needs to start the JavaScript SDK.
// The client-side ID is safe to share with browsers. The SDK key is not.
function getConfig(request, response) {
    response.json({ clientSideId: clientSideId, shoppers: SHOPPERS });
}

// GET /api/products?shopper=alex-rivera
// Evaluates the memberPricing flag in Node.js for the chosen shopper.
async function getProducts(request, response) {
    // Find the shopper the browser asked for. Fall back to the guest.
    const shopper = SHOPPERS.find((each) => each.key === request.query.shopper) || SHOPPERS[0];
    const context = buildContext(shopper);

    // Evaluate the flag. The last argument is the fallback value, used when
    // the flag does not exist or LaunchDarkly cannot be reached.
    const memberPricing = await client.boolVariation('memberPricing', context, false);

    const products = PRODUCTS.map((product) => ({
        ...product,
        // Members get 15% off, rounded to the nearest dollar.
        memberPrice: memberPricing ? Math.round(product.price * 0.85) : null,
    }));

    response.json({ memberPricing: memberPricing, products: products });
}

app.get('/api/config', getConfig);
app.get('/api/products', getProducts);

// Everything else is a plain file from the static folder. The header tells
// browsers to check for a newer copy every time, so your edits always
// show up.
app.use(express.static('static', {
    setHeaders: (response) => response.set('Cache-Control', 'no-cache'),
}));

// ---------------------------------------------------------------------------
// Start up
// ---------------------------------------------------------------------------

// Express calls this function when the server is listening, or with an
// error if it cannot start, for example when another program is using the
// port.
const server = app.listen(PORT, '0.0.0.0', (error) => {
    if (error) {
        console.error(`Could not start the server on port ${PORT}: ${error.message}`);
        process.exit(1);
    }
    console.log(`ToggleWear Mini is running at http://localhost:${PORT}`);
});

// This runs when you press Ctrl+C. Stop the server, send any analytics
// events that are still waiting, then disconnect.
process.on('SIGINT', async () => {
    server.close();
    await client.flush();
    client.close();
    console.log('Service closed successfully');
    process.exit(0);
});
