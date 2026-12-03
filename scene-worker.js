import { createGraphics } from "./scene-graphics.js";
let graphics;
self.onmessage = async ({ data }) => {
  try {
    if (data.type === "init") {
      data.canvas.addEventListener("webglcontextlost", (event) => {
        event.preventDefault();
        self.postMessage({ type: "lost" });
      });
      graphics = await createGraphics(data.canvas, data.urls);
      await graphics.prepare(data.frame);
      self.postMessage({ type: "ready" });
    } else if (data.type === "frame" && graphics) {
      graphics.render(data.frame);
      self.postMessage({ type: "frame", id: data.id });
    } else if (data.type === "dispose") {
      graphics?.dispose();
      self.close();
    }
  } catch (error) {
    self.postMessage({ type: "error", message: "Scene renderer unavailable" });
  }
};
