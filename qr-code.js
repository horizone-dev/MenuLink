/** Encode once, off the UI thread, then reuse the same scannable SVG at every stand. */
export async function renderTableCodes() {
  const nodes = [...document.querySelectorAll(".code")];
  if (!nodes.length) return;
  const url = new URL("demo.html?table=08", location.href).href;
  let svg;
  try {
    svg = await new Promise((resolve, reject) => {
      const worker = new Worker(new URL("./qr-worker.js", document.baseURI), {
        type: "module",
      });
      const timer = setTimeout(() => {
        worker.terminate();
        reject(Error("QR worker timed out"));
      }, 5000);
      const finish = () => {
        clearTimeout(timer);
        worker.terminate();
      };
      worker.onmessage = ({ data }) => {
        finish();
        data.svg ? resolve(data.svg) : reject(Error("QR unavailable"));
      };
      worker.onerror = (event) => {
        event.preventDefault();
        finish();
        reject(Error("QR worker unavailable"));
      };
      worker.postMessage({ url });
    });
  } catch {
    // Browsers without module workers retain the same QR, generated once during idle time.
    await new Promise((resolve) =>
      "requestIdleCallback" in window
        ? requestIdleCallback(resolve, { timeout: 1000 })
        : setTimeout(resolve, 0),
    );
    const { default: qr } = await import("./assets/qr.js");
    const code = qr(0, "M");
    code.addData(url);
    code.make();
    svg = code.createSvgTag({ cellSize: 3, margin: 12, scalable: true });
  }
  for (const node of nodes) node.innerHTML = svg;
  performance.mark("menulink:qr-ready");
}
