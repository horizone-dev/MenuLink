# MenuLink marketing website

Static HTML, CSS and ES modules with a local Three.js dependency. The marketing site and all demonstrations are isolated from operational restaurant services.

## Windows commands

Use Node.js and npm from PowerShell.

    Set-Location 'C:\Users\EXPERT\Downloads\menulink-marketing-website (1)\menulink-marketing-site'
    npm.cmd ci
    npm.cmd run dev

Open http://127.0.0.1:8080. Stop the server with Ctrl+C before switching modes.

    npm.cmd run build
    npm.cmd run preview

The build validates JavaScript and catalog JSON, bundles ES modules with shared chunks, minifies CSS and copies public assets into dist. Final production deployment requires owner approval.

## Modules

- index.html, styles.css and studio.css define the marketing page and responsive layouts.
- brand.css owns the marketing identity, local DM Sans typography and restaurant photo cards. Demo-only tokens and layouts live in demo.css.
- three-scene.js coordinates scroll, pause, replay and step controls.
- scene-renderer.js owns the CSS3D camera and product surfaces. scene-layout.js shares poses with the WebGL backend. scene-backend.js selects the worker or main-thread fallback. scene-graphics.js owns geometry, materials and lighting. Product screens remain real HTML.
- product.js and product.css supply the shared sample menu and order tickets.
- demo.js supplies guest checkout, counter transitions, menu availability and branding.
- demo-store.js owns the browser-local storage namespace and malformed-data handling.
- site-config.js contains the WhatsApp enquiry number and feature catalog location.
- build.js creates the static production directory. server.js supports local development and production preview.

Three.js 0.171.0 is pinned in package-lock.json. The build bundles its local imports and vendor/CSS3DRenderer.js without runtime CDN access. Preserve the matching direct imports when upgrading. Licenses remain under assets.

## Demonstrations

- demo.html?table=08 opens the Table 08 dine-in menu.
- demo.html opens pickup and delivery with no table assignment.
- demo.html?counter opens the counter. Open it in a second tab of the same browser to see new sample orders and hear enabled notifications.

Orders and settings use the menulink.sample.v1 localStorage namespace. Sample delivery details persist in that browser. Blocked storage falls back to page memory and displays a notice on checkout. Cross-tab synchronization requires working browser storage. No authentication, operational database, payment gateway or restaurant API is connected.

The table QR is generated from the current page origin and directory. It points to demo.html?table=08 on the marketing host. Deploy the full dist directory together. Verify physical scanning after deployment before printing QR material.

Enquiries prepare a WhatsApp message for +971588851680. Visitors review and send the message themselves.

## Motion and performance

The scene loads after the useful initial page. Pixel density is capped at 1.5. Geometry, wood grain and contact shadows are baked into committed assets by scripts/bake-scene.mjs. GPU startup runs in an OffscreenCanvas worker when available. Soft contact shadows avoid an additional GPU shadow pass. Camera rendering stops when transitions settle and while the browser tab is hidden. Reduced-motion mode starts paused and camera changes happen immediately. Save-Data and low-memory devices retain the lightweight DOM tour. WebGL failure and context loss preserve the tour controls and guest-demo links.

## Verification

With npm run preview running in a separate terminal and Chrome installed:

    npm.cmd run test:functional
    npm.cmd run test:experience

The experience suite checks five viewport widths, genuine Three.js initialization, tour controls, local anchors, horizontal overflow, WhatsApp draft URLs, automated accessibility, enabled audio notification generation, reduced motion and the lightweight fallback. Tests create sample orders only. Screenshots go into screenshots and the experience report into qa/results.json.

See TEST_RESULTS.md for measured results and remaining real-device checks.

## Asset credits

Food photographs are Pexels images 1213710 and 1279330. The restaurant service photograph is Pexels image [262978](https://www.pexels.com/photo/262978/). DM Sans is hosted locally under the SIL Open Font License retained in assets/dm-sans-LICENSE.txt. The QR generator is qrcode-generator by Kazuhiko Arase, MIT licensed. Three.js uses the MIT license, retained in assets/three-LICENSE.txt.

The default sample restaurant theme is Amber. Previously saved Forest, Terracotta and Midnight choices remain supported. Dish descriptions are sample content. Sample dishes and prices are preserved.
## Staging verification

The .openai/hosting.json identity belongs to the separate MenuLink staging Site. The final production domain requires explicit owner approval.

    npm.cmd run build:staging
    npm.cmd run preview
    npm.cmd run test:security
    npm.cmd run test:compatibility
    npm.cmd run test:edges

The staging build includes a sample-data banner, noindex metadata, robots exclusions and static response policies. Normal builds retain the demo noindex policy and omit the staging banner. Security headers are shared between the local server and the generated static _headers file. The deployed response headers must be checked because a hosting proxy can override them. Cloudflare documents static header handling at https://developers.cloudflare.com/workers/static-assets/headers/.

Browser compatibility tests use Playwright Chrome, Edge, Firefox and WebKit. Install the additional engines with npx.cmd playwright install firefox webkit. WebKit on Windows approximates engine compatibility. Physical Safari and audio output require device verification.

PREPRODUCTION_REPORT.md is a generated verification artifact retained locally and excluded from the staging source snapshot. It records staging access, deployed checks and the manual-device checklist.
The staging Site uses the generated dist/server/index.js Worker to serve the explicit public asset allowlist and enforce response headers. This wrapper contains static files and HTTP response handling only. All restaurant sample orders still remain in browser storage. It provides no order API or operational restaurant integration. The normal npm run build command continues to emit the standalone static site. Always use npm run build:staging when saving a version of the staging Site.
## Optimized production build

The runtime now uses bundled, tree-shaken modules from the pinned npm Three.js version. Camera math stays on the UI thread, with the shared WebGL implementation in scene-graphics.js running in scene-worker.js through OffscreenCanvas where supported. The equivalent main-thread backend remains available. qr-worker.js computes one reusable table code. Rendering uses acknowledged frames, elapsed-time damping and offscreen/visibility suspension.

The committed assets/generated resources preserve the original geometry and texture pixels. Regenerate them with npm.cmd run assets:scene after editing scene-layout.js. Photo variants are regenerated with npm.cmd run assets:photos. The regular npm.cmd run dev entry point builds and serves dist; restart it after source edits.

OPTIMIZATION_REPORT.md records the performance protocol and remaining physical-device checks. Raw comparison runs and traces remain in .staging-artifacts/performance. qa/performance.mjs verifies that the full scene rendered before accepting an audit. Its six-second observation window and readiness observer are identical for both snapshots. SEO is audited on the indexable production build, while private staging retains noindex.

## Refined restaurant demos

The demo loads only demo.css and its ES module graph. Its design tokens are scoped to .demo-page and never override the homepage or device screens. demo-components.js owns safe text escaping, icons, segmented controls and empty states. demo-ui.js renders the guest menu, cart, confirmation and counter views. demo.js handles state, focus restoration, validation, URL changes, storage events and user-enabled audio. Restaurant branding is scoped to the guest surface through --brand.

The menu and cart share product.js prices and item definitions. All order methods retain the existing storage schema. Remote URLs omit the table query. The explicit Dine-in control selects Table 08. Counter status actions carry the rendered status and ignore stale actions after another tab advances an order.

Additional verification commands

    npm.cmd run test:refinement
    node qa/demo-performance.mjs

The refinement suite covers all six views at 360, 390, 768, 1024 and 1440 pixels. Lighthouse demo SEO scores deliberately reflect noindex. Private staging also remains noindex. Use the homepage production build for indexable SEO checks. Physical-device tests remain separate from desktop browser automation.
