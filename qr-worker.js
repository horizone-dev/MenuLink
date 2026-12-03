import qr from "./assets/qr.js";
self.onmessage = ({ data }) => {
  try {
    const code = qr(0, "M");
    code.addData(data.url);
    code.make();
    self.postMessage({
      svg: code.createSvgTag({ cellSize: 3, margin: 12, scalable: true }),
    });
  } catch {
    self.postMessage({ error: true });
  }
};
