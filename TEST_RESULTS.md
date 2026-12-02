# Verification results

Verified locally on 2 December 2026 in Windows Chrome against the production build.

## Visual update

The warm identity uses burnt orange, cream, espresso and locally hosted DM Sans. Real food and restaurant photographs replace the illustrated product cards. Shared sample order components power the counter preview. The customer menu includes dish descriptions and larger photos. The counter includes live sample-order counts and responsive order cards. Three.js materials use warm metal, wood grain and soft contact shadows. Existing sample dish prices are retained.

## Passed

- Production build and JavaScript/JSON checks.
- Genuine WebGL and CSS3D scene initialization at 360, 390, 768, 1024 and 1440 pixels.
- No horizontal page overflow at those widths.
- Five tour steps, pause, replay, scroll progression and keyboard device activation.
- Lightweight tour when the scene module is unavailable.
- Recovery after simulated WebGL context loss.
- Reduced motion starts paused.
- Category filtering, adding/removing dishes, quantities and AED totals.
- Dine-in, pickup and delivery sample checkout.
- Required delivery name, phone and address inputs.
- Counter order receipt across browser tabs and status transitions.
- Guest branding and availability updates across browser tabs.
- Notification oscillator starts on each new-order event after sound is enabled, in a running AudioContext.
- All three enquiry types prepare the correct WhatsApp number and encoded draft.
- Local navigation anchors resolve.
- The Delivery card opens delivery checkout directly. Table 08 takes precedence when both mode and table parameters are present.
- Malformed saved settings and orders do not break the demos.
- Automated axe checks found zero WCAG A/AA violations on the homepage, guest menu and counter.
- No page errors or broken resource responses in the production experience suite.

## Lighthouse mobile lab run

The orange-theme production homepage scored 93 performance, 100 accessibility, 100 best practices and 100 SEO. Largest contentful paint was 1.4 seconds, cumulative layout shift was 0.003 and total blocking time was 300 milliseconds. These are local simulated mobile lab measurements. Real-user Core Web Vitals depend on the deployed host, network and device.

## Remaining verification

- Physical phone-camera scanning against the approved deployed domain.
- Human listening check for speaker volume and browser/OS sound settings.
- Safari/iOS and physical Android touch/GPU checks.
- Real WhatsApp application handoff on a phone. The generated URLs and messages were tested locally.
- Production HTTPS, host compression/cache headers and real-user Core Web Vitals after deployment.

The sample counter synchronizes tabs within the same browser and origin. It does not synchronize orders across separate physical devices. Sample data stays isolated from operational restaurant systems.

The static build is prepared for owner review. Deployment remains pending explicit approval.
