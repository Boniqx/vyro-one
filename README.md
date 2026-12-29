# Vyro One

Vyro One is a public Next.js storefront demo. Anyone with the link can explore the tour and try checkout in their browser. The price, wearer, address, payment method, order and delivery history are fictional. There are no payment or fulfillment connections, and the site does not collect card details. The header and purchase panel identify the demo throughout the tour, checkout and order history.

## Local development

Use Node.js 22.19 or newer and npm. Browser checks require installed Google Chrome.

- `npm ci` installs pinned dependencies.
- `npm run dev` starts the Next.js development server on loopback.
- `npm run build` generates a static export in `out/`. This is the complete static web root. It needs no server-side Next.js processes.
- `npm run preview` serves that export locally at http://127.0.0.1:4196/. Restart preview after rebuilding since it caches the exported files in memory.
- `npm test` runs the local order and inventory tests.
- `npm run test:browser` checks the export in desktop and phone views on port 4296. It starts its own preview if necessary.
- With preview running, `npm run audit` writes Lighthouse mobile and desktop HTML and JSON reports to `reports/`. Use `npm run audit -- http://127.0.0.1:4196/ reports` to specify a different URL or report folder.

The preview script binds to loopback. Serve the files in `out/` at the site root. The HTML requests `noindex, nofollow`. The robots.txt file allows crawlers to read those directives. Keep the demo notices visible wherever the link is shared.

## How the site works

The App Router renders all six tour chapters as HTML during the build. The first image uses a responsive WebP source set. A visitor's navigation intent starts loading the WebGL scene. Checkout and tech specs load separately when requested. Scroll, swipes, keyboard events and on-screen controls share a single animation loop. The loop updates transforms and projects callout coordinates without forcing React to re-render every frame. The model caches bounds and batches static circuit components. Reduced motion and browsers without WebGL 2 use pre-rendered views.

Use Buy now → Order history → Clear order history to reset the local stock. Receipts persist in the same browser and origin when local storage is available. Status updates advance every four seconds. A temporary in-memory store is used if browser storage is unavailable. Production checkout would require a server-side inventory and payment authority.

## References

The [W610 listing from Shenzhen Dowdon](https://www.alibaba.com/pla/W610-AI-Smart-Glasses-Sunglasses-with_1601716119654.html?biz=pla&mark=google_shopping&pcy=ca_en&product_id=1601716119654&searchText=smart+wearable+headset) informed the renders and feature copy. The brand, AI-generated images, geometry, internal layout, combinations and fit choices are illustrative. Supplier quality, product capabilities and commercial rights need verification before launch. The export excludes the raw supplier photos.

DM Sans is bundled under the SIL Open Font License in `public/assets/FONT-LICENSE.txt`. Three.js, React, React DOM and Next.js are distributed under the MIT license.
