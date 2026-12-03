/** OffscreenCanvas keeps context creation, shaders, textures and drawing off the UI thread. */
function workerBackend(canvas, frame, urls, onLost) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./scene-worker.js", document.baseURI), {
      type: "module",
    });
    const pending = new Map();
    let nextId = 0,
      ready = false;
    const timer = setTimeout(
      () => fail(Error("Scene worker startup timed out")),
      15000,
    );
    function fail(error) {
      clearTimeout(timer);
      for (const job of pending.values()) job.reject(error);
      pending.clear();
      if (!ready) {
        worker.terminate();
        reject(error);
      } else onLost();
    }
    worker.onerror = (event) => {
      event.preventDefault();
      fail(Error("Scene worker unavailable"));
    };
    worker.onmessage = ({ data }) => {
      if (data.type === "ready") {
        ready = true;
        clearTimeout(timer);
        resolve({
          mode: "worker",
          render(nextFrame) {
            return new Promise((resolve, reject) => {
              const id = ++nextId;
              pending.set(id, { resolve, reject });
              worker.postMessage({ type: "frame", frame: nextFrame, id });
            });
          },
          dispose() {
            clearTimeout(timer);
            for (const job of pending.values())
              job.reject(new DOMException("Scene closed", "AbortError"));
            pending.clear();
            worker.terminate();
          },
        });
      } else if (data.type === "frame") {
        pending.get(data.id)?.resolve();
        pending.delete(data.id);
      } else if (data.type === "lost" || data.type === "error")
        fail(Error("WebGL context unavailable"));
    };
    try {
      const offscreen = canvas.transferControlToOffscreen();
      worker.postMessage({ type: "init", canvas: offscreen, frame, urls }, [
        offscreen,
      ]);
    } catch (error) {
      fail(error);
    }
  });
}
export async function createBackend(host, frame, urls, onLost) {
  let canvas = document.createElement("canvas");
  canvas.className = "scene-webgl";
  host.append(canvas);
  if (typeof Worker !== "undefined" && canvas.transferControlToOffscreen) {
    try {
      return { canvas, ...(await workerBackend(canvas, frame, urls, onLost)) };
    } catch {
      canvas.remove();
      canvas = document.createElement("canvas");
      canvas.className = "scene-webgl";
      host.append(canvas);
    }
  }
  // The identical graphics implementation remains available on browsers without worker WebGL.
  const { createGraphics } = await import("./scene-graphics.js");
  const graphics = await createGraphics(canvas, urls);
  canvas.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      onLost();
    },
    { once: true },
  );
  await graphics.prepare(frame);
  return {
    canvas,
    mode: "main",
    render(nextFrame) {
      graphics.render(nextFrame);
      return Promise.resolve();
    },
    dispose() {
      graphics.dispose();
    },
  };
}
