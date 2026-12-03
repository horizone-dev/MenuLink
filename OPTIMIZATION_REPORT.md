# Production optimization verification — 3 December 2026

The orange identity, photography, full geometry, materials, camera poses and working demonstrations are preserved.

## Identical-condition comparison

Lighthouse 13.6.0, installed Chrome, fresh profiles, same localhost origin and gzip server, default mobile/desktop throttling profiles. Three alternating before/after runs per profile. Both builds used the same six-second observation window and non-mutating readiness observer. Every accepted trace confirms full Three.js rendering. Experimental results from a missing quaternion import were excluded, the import was corrected, and the final series was rerun.

| Metric | Before mobile | Optimized mobile |
| --- | --- | --- |
| Performance, three runs | 94 / 93 / 81 | 100 / 99 / 100 |
| TBT, three runs | 287 / 298.5 / 773.5ms | 0 / 44.7 / 0ms |
| LCP, three runs | 0.915 / 1.538 / 1.524s | 0.922 / 1.604 / 0.916s |
| CLS, worst run | 0.00281 | 0.000322 |

Desktop performance changed from 100 / 99 / 100 to 100 / 100 / 100. Optimized desktop TBT was 0ms in all runs, LCP was 0.258–0.411s and CLS was below 0.000066. Accessibility, Best Practices and SEO scored 100 in every before/after run. All optimized runs meet the requested thresholds.

Raw reports and compressed traces are under .staging-artifacts/performance/{before,after}/*-final-*. Summary data is qa/optimization-comparison.json. The snapshots are immutable copies of the actual indexable build. Private staging deliberately retains noindex and owner access; its indexing restrictions are not removed to obtain an SEO score.

## Root cause and implementation

The historic 740ms result varied by run. The controlled baseline reproduced 773.5ms in one run. Trace inspection found a roughly 163ms first draw, additional initialization and layout tasks. This was startup blocking, rather than a continuous animation loop.

WebGL context creation, shader compilation, texture upload and rendering now execute in an OffscreenCanvas worker. Real DOM screens remain on the UI thread. One acknowledged frame at a time keeps both cameras aligned and prevents a growing message queue. Frame-rate-independent damping preserves movement on slower devices. Rendering stops when settled, hidden or offscreen. An identical main-thread renderer supports browsers without worker WebGL.

Geometry is baked from the original rounded shapes into typed buffers. Wood and contact-shadow textures are lossless copies of the original canvas drawing. Camera math is split from WebGL/shader code. QR encoding happens once in a separate worker. Code splitting and CSS/JavaScript minification reduce main-thread work.

Responsive AVIF/WebP photos retain original JPEG fallbacks. Largest AVIF files are restaurant 40,197 B, bowl 25,305 B and pasta 15,096 B, versus original JPEGs of 115,170 B, 59,685 B and 40,849 B. Small menu thumbnails use 160px sources. Sharp 0.35.6 regenerates the variants.

## Architecture and developer commands

- scene-layout.js holds shared dimensions and camera poses.
- scene-renderer.js manages DOM screens, acknowledged frames and lifecycle.
- scene-backend.js chooses worker rendering or equivalent main-thread fallback.
- scene-graphics.js is the single WebGL implementation.
- scene-worker.js and qr-worker.js run expensive startup work off the UI thread.
- scripts/bake-scene.mjs and scripts/optimize-images.mjs regenerate committed assets.
- build.js bundles ESM entries and shared chunks with esbuild. Source files remain readable.

Run npm.cmd run dev to build and serve. Use npm.cmd run build for indexable static output and npm.cmd run build:staging for the protected staging wrapper. Regenerate assets with npm.cmd run assets:scene and npm.cmd run assets:photos.

## Remaining manual verification

Physical mid-range Android frame pacing and thermal behavior, iPhone/Safari audio, physical QR scanning, real WhatsApp handoff, screen readers and real-user Core Web Vitals remain device checks. Emulation and lab measurements do not establish physical-device performance. Sample orders still synchronize between tabs in one browser, with operational restaurant systems isolated.

The existing private staging environment is the review destination. Final production publication requires explicit approval.

## Final regression outcomes

Chrome, Edge, Firefox and Windows WebKit passed all five responsive widths and all three sample checkout modes. Functional, accessibility, security, GPU-loss and history-restoration checks passed. WebKit audio remains a physical Safari check because its Windows automation engine lacks the audio API. npm audit reports zero known vulnerabilities.

Optimized build published successfully to the existing owner-only staging site on 3 December 2026. Commit 59fe71c3bb29b6acfac7ba40fe01a65f45a272cd. Final production approval remains pending.
Hosted verification also passed on the optimized private deployment. All four demo routes returned 200, the generated QR decoded to the staging Table 08 URL, all three orders reached the counter, notifications and WhatsApp drafts worked, response security headers were present, and anonymous access returned 401. Hosted screenshots are screenshots/optimized-staging-desktop.png and screenshots/optimized-staging-mobile.png. Hosted evidence is .staging-artifacts/optimized-live/deployed-checks.json.

A single unthrottled authenticated desktop navigation recorded 1.78s LCP and CLS 0.000171. These are separate from the identical-condition lab comparison. Page Resource Timing excludes dedicated-worker fetches, so its transferred-byte total is not used as a whole-site before/after claim.
