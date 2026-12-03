/**
 * DOM screens stay on the UI thread. A worker draws the identical WebGL scene.
 * One acknowledged frame at a time keeps CSS and GPU cameras aligned without a queue.
 */
import { Scene } from "three/src/scenes/Scene.js";
import { PerspectiveCamera } from "three/src/cameras/PerspectiveCamera.js";
import { Vector3 } from "three/src/math/Vector3.js";
import { CSS3DRenderer, CSS3DObject } from "./vendor/CSS3DRenderer.js";
import { poses, surfaces } from "./scene-layout.js";
import { createBackend } from "./scene-backend.js";

export async function createRestaurantScene(host, onSelect, initialStep = 0) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(35, 1, 0.1, 40),
    css = new CSS3DRenderer();
  css.domElement.className = "scene-html";
  const elements = surfaces.map((definition) => ({
    definition,
    element: host.querySelector(definition.selector),
  }));
  const eye = new Vector3(),
    focus = new Vector3(),
    destination = new Vector3(),
    target = new Vector3();
  let resize,
    intersection,
    backend,
    disposed = false,
    scheduled = 0,
    busy = false,
    pending = false,
    visible = true,
    lastTime = 0,
    progress = 0,
    step = initialStep,
    cssSize = "";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function setTargets(n, instant) {
    step = n;
    destination.set(...poses[n].slice(0, 3));
    target.set(...poses[n].slice(3));
    if (host.clientWidth < 420) destination.z -= 0.5;
    if (instant) {
      eye.copy(destination);
      focus.copy(target);
    }
  }
  setTargets(initialStep, true);
  function snapshot() {
    return {
      eye: eye.toArray(),
      focus: focus.toArray(),
      step,
      progress,
      width: Math.max(1, host.clientWidth),
      height: Math.max(1, host.clientHeight),
      pixelRatio: Math.min(devicePixelRatio, 1.5),
    };
  }
  function present(frame) {
    if (disposed) return;
    const size = frame.width + "," + frame.height;
    if (cssSize !== size) {
      css.setSize(frame.width, frame.height);
      camera.aspect = frame.width / frame.height;
      camera.updateProjectionMatrix();
      cssSize = size;
    }
    camera.position.set(...frame.eye);
    camera.lookAt(...frame.focus);
    for (const { definition, object } of elements) {
      if (!object) continue;
      if (definition.selector === ".handset")
        object.rotation.y = frame.step === 1 ? -0.07 : 0;
      if (definition.selector === ".terminal")
        object.visible = frame.step === 4;
    }
    css.render(scene, camera);
  }
  function request() {
    pending = true;
    if (!scheduled && !busy && !disposed && visible && !document.hidden)
      scheduled = requestAnimationFrame(draw);
  }
  async function draw(time) {
    scheduled = 0;
    if (disposed || !visible || document.hidden) return;
    pending = false;
    const seconds = lastTime
      ? Math.min((time - lastTime) / 1000, 0.05)
      : 1 / 60;
    lastTime = time;
    const alpha = reduced.matches ? 1 : 1 - Math.exp(-seconds / 0.17);
    eye.lerp(destination, alpha);
    focus.lerp(target, alpha);
    progress += seconds * 4.8;
    const frame = snapshot();
    busy = true;
    try {
      await backend.render(frame);
      if (!document.hidden && visible) present(frame);
    } catch {
      if (!disposed) restoreFallback();
    } finally {
      busy = false;
    }
    if (
      pending ||
      eye.distanceTo(destination) > 0.002 ||
      focus.distanceTo(target) > 0.002
    )
      request();
  }
  const resource = (name) =>
    new URL("./assets/generated/" + name, document.baseURI).href;
  const urls = {
    metadata: resource("scene-geometry.json"),
    geometry: resource("scene-geometry.bin"),
    wood: resource("wood.webp"),
    shadow: resource("shadow.webp"),
  };
  const first = snapshot();
  try {
    backend = await createBackend(host, first, urls, () => restoreFallback());
  } catch {
    host.querySelectorAll(".scene-webgl").forEach((canvas) => canvas.remove());
    throw Error("Scene unavailable");
  }
  if (disposed) {
    backend.dispose();
    backend.canvas.remove();
    return () => {};
  }
  backend.canvas.dataset.backend = backend.mode;
  backend.canvas.setAttribute("aria-hidden", "true");
  for (const entry of elements) {
    const { element, definition } = entry;
    element.classList.add("three-surface");
    element.style.width = definition.pixels[0] + "px";
    element.style.height = definition.pixels[1] + "px";
    const object = new CSS3DObject(element);
    object.scale.setScalar(definition.scale);
    object.position.set(...definition.position);
    object.rotation.z = definition.rotationZ || 0;
    scene.add(object);
    entry.object = object;
    if (definition.action !== undefined) {
      element.removeAttribute("inert");
      element.setAttribute("role", "button");
      element.tabIndex = 0;
      element.setAttribute("aria-describedby", "tour-description");
      element.setAttribute("aria-labelledby", definition.label);
      for (const child of element.children)
        child.setAttribute("aria-hidden", "true");
      element.addEventListener("click", () => onSelect(definition.action));
      element.addEventListener("keydown", (event) => {
        if (["Enter", " "].includes(event.key)) {
          event.preventDefault();
          onSelect(definition.action);
        }
      });
    }
  }
  host.append(css.domElement);
  host.classList.add("three-ready");
  host.dataset.sceneBackend = backend.mode;
  present(first);
  performance.mark("menulink:scene-ready");
  resize = new ResizeObserver(() => {
    setTargets(step, true);
    request();
  });
  resize.observe(host);
  intersection = new IntersectionObserver(
    (entries) => {
      visible = entries[0].isIntersecting;
      if (visible) {
        lastTime = 0;
        request();
      } else {
        cancelAnimationFrame(scheduled);
        scheduled = 0;
      }
    },
    { threshold: 0 },
  );
  intersection.observe(host);
  function visibility() {
    lastTime = 0;
    if (document.hidden) {
      cancelAnimationFrame(scheduled);
      scheduled = 0;
    } else request();
  }
  function pagehide(event) {
    cancelAnimationFrame(scheduled);
    scheduled = 0;
    lastTime = 0;
    if (!event.persisted) dispose();
  }
  function pageshow() {
    lastTime = 0;
    request();
  }
  function detach() {
    resize?.disconnect();
    intersection?.disconnect();
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("resize", request);
    window.removeEventListener("pagehide", pagehide);
    window.removeEventListener("pageshow", pageshow);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(scheduled);
    detach();
    backend?.dispose();
  }
  function restoreFallback() {
    if (disposed) return;
    dispose();
    for (const { element } of elements) {
      element.removeAttribute("style");
      element.classList.remove("three-surface");
      element.removeAttribute("role");
      element.removeAttribute("tabindex");
      host.append(element);
    }
    backend?.canvas.remove();
    css.domElement.remove();
    host.classList.remove("three-ready");
    delete host.dataset.sceneBackend;
  }
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("resize", request);
  window.addEventListener("pagehide", pagehide);
  window.addEventListener("pageshow", pageshow);
  return (n, instant = reduced.matches) => {
    if (disposed) return;
    setTargets(n, instant);
    request();
  };
}
