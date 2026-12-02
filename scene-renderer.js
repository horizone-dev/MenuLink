/**
 * WebGL device materials and CSS3D product screens share one camera.
 * Render on demand, cap pixel density and release GPU resources on page exit.
 */
import * as T from "./assets/three.module.js";
import { CSS3DRenderer, CSS3DObject } from "./assets/CSS3DRenderer.js";
export function createRestaurantScene(host, onSelect) {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));

  const scene = new T.Scene(),
    screens = new T.Scene();
  const css = new CSS3DRenderer(),
    camera = new T.PerspectiveCamera(35, 1, 0.1, 40);
  renderer.domElement.className = "scene-webgl";
  css.domElement.className = "scene-html";

  host.append(renderer.domElement, css.domElement);
  scene.add(new T.HemisphereLight(0xffffff, 0x79543c, 1.8));
  const light = new T.DirectionalLight(0xffffff, 2.5);
  light.position.set(-3, 5, 6);
  scene.add(light);
  const grain = document.createElement("canvas");
  grain.width = 512;
  grain.height = 512;
  const context = grain.getContext("2d");
  const base = context.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, "#d7b48a");
  base.addColorStop(0.5, "#ead0ad");
  base.addColorStop(1, "#cfa67b");
  context.fillStyle = base;
  context.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 150; i++) {
    const y = i * 3.6;
    context.strokeStyle = "rgba(99,59,27,.065)";
    context.lineWidth = 0.5;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(
      160,
      y + Math.sin(i) * 9,
      350,
      y - 5,
      512,
      y + Math.cos(i) * 8,
    );
    context.stroke();
  }
  const wood = new T.CanvasTexture(grain);
  wood.colorSpace = T.SRGBColorSpace;

  const metal = new T.MeshStandardMaterial({
    color: 0x786553,
    metalness: 0.7,
    roughness: 0.25,
  });
  const dark = new T.MeshStandardMaterial({
    color: 0x30251f,
    metalness: 0.4,
    roughness: 0.3,
  });
  const ivory = new T.MeshStandardMaterial({ color: 0xfff5e6, roughness: 0.5 });
  function box(w, h, d, material, x, y, z) {
    const radius = Math.min(0.12, w / 5, h / 5);
    const shape = new T.Shape();
    const x0 = -w / 2,
      y0 = -h / 2,
      r = radius;
    shape.moveTo(x0 + r, y0);
    shape.lineTo(x0 + w - r, y0);
    shape.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
    shape.lineTo(x0 + w, y0 + h - r);
    shape.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
    shape.lineTo(x0 + r, y0 + h);
    shape.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
    shape.lineTo(x0, y0 + r);
    shape.quadraticCurveTo(x0, y0, x0 + r, y0);
    const geometry = new T.ExtrudeGeometry(shape, {
      depth: d,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.007,
      bevelSegments: 2,
      curveSegments: 6,
    });
    geometry.translate(0, 0, -d / 2);
    const mesh = new T.Mesh(geometry, material);
    mesh.position.set(x, y, z);

    scene.add(mesh);
    return mesh;
  }
  box(
    8,
    0.13,
    4,
    new T.MeshStandardMaterial({ map: wood, roughness: 0.72 }),
    0,
    -1.18,
    -0.7,
  );
  // Baked soft contact shadows avoid a second GPU render pass.
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shadowContext = shadowCanvas.getContext("2d");
  const falloff = shadowContext.createRadialGradient(64, 64, 3, 64, 64, 64);
  falloff.addColorStop(0, "rgba(47,28,12,.38)");
  falloff.addColorStop(0.5, "rgba(47,28,12,.14)");
  falloff.addColorStop(1, "rgba(47,28,12,0)");
  shadowContext.fillStyle = falloff;
  shadowContext.fillRect(0, 0, 128, 128);
  const shadowTexture = new T.CanvasTexture(shadowCanvas);
  function contactShadow(x, z, width, depth) {
    const shadow = new T.Mesh(
      new T.PlaneGeometry(width, depth),
      new T.MeshBasicMaterial({
        map: shadowTexture,
        transparent: true,
        depthWrite: false,
      }),
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(x, -1.107, z);
    scene.add(shadow);
    return shadow;
  }
  contactShadow(0.52, 0.14, 1.8, 0.7);
  contactShadow(-0.86, 0.12, 1.5, 0.9);
  const counterShadow = contactShadow(2.8, -0.6, 1.4, 0.9);
  const phone = box(1.22, 2.25, 0.12, metal, 0.52, 0.02, 0.1);
  phone.rotation.z = -0.055;
  box(0.87, 1.17, 0.065, ivory, -0.86, -0.45, 0.28);
  box(0.96, 0.07, 0.55, metal, -0.86, -1.07, 0.12);
  const terminalBody = box(2.45, 1.58, 0.16, dark, 2.8, 0, -0.6);
  const terminalStem = box(0.15, 0.5, 0.15, metal, 2.8, -0.85, -0.7);
  const terminalBase = box(0.9, 0.07, 0.55, metal, 2.8, -1.08, -0.6);
  function surface(selector, w, h, scale, x, y, z, rz = 0) {
    const element = host.querySelector(selector);
    element.classList.add("three-surface");
    element.style.width = w + "px";
    element.style.height = h + "px";
    const object = new CSS3DObject(element);
    object.scale.setScalar(scale);
    object.position.set(x, y, z);
    object.rotation.z = rz;
    screens.add(object);
    return object;
  }
  const phoneUI = surface(
    ".handset",
    252,
    472,
    0.00455,
    0.52,
    0.02,
    0.19,
    -0.055,
  );
  surface(".stand", 180, 245, 0.0046, -0.86, -0.45, 0.325);
  const terminalUI = surface(".terminal", 510, 310, 0.0046, 2.8, 0, -0.51);
  function deviceAction(object, step) {
    const element = object.element;
    element.removeAttribute("inert");
    element.setAttribute("role", "button");
    element.setAttribute("tabindex", "0");
    element.setAttribute("aria-describedby", "tour-description");
    element.setAttribute("aria-labelledby", step === 2 ? "screen" : "inbox");
    for (const child of element.children)
      child.setAttribute("aria-hidden", "true");
    element.addEventListener("click", () => onSelect(step));
    element.addEventListener("keydown", (event) => {
      if (["Enter", " "].includes(event.key)) {
        event.preventDefault();
        onSelect(step);
      }
    });
  }
  deviceAction(phoneUI, 2);
  deviceAction(terminalUI, 4);

  const scan = box(
    0.72,
    0.012,
    0.012,
    new T.MeshBasicMaterial({ color: 0xf3a15b }),
    -0.86,
    -0.45,
    0.34,
  );
  const poses = [
    [-0.1, 0.12, 5.5, -0.1, -0.05, 0],
    [-0.65, 0.05, 4.9, -0.4, -0.2, 0.2],
    [0.5, 0.08, 4.3, 0.5, 0, 0],
    [0.5, 0.04, 4.3, 0.5, 0, 0],
    [2.8, 0.02, 4.65, 2.8, -0.05, -0.5],
  ];
  const focus = new T.Vector3(),
    target = new T.Vector3(),
    destination = new T.Vector3();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0,
    step = 0,
    progress = 0,
    disposed = false;
  function draw() {
    frame = 0;
    if (disposed || document.hidden) return;
    camera.position.lerp(destination, 0.09);
    focus.lerp(target, 0.09);
    camera.lookAt(focus);
    terminalBody.visible =
      terminalStem.visible =
      terminalBase.visible =
      terminalUI.visible =
        step === 4;
    counterShadow.visible = step === 4;
    scan.visible = step === 1;
    scan.position.y = -0.45 + Math.sin(progress) * 0.4;
    phone.rotation.y = phoneUI.rotation.y = step === 1 ? -0.07 : 0;
    renderer.render(scene, camera);
    css.render(screens, camera);
    if (
      camera.position.distanceTo(destination) > 0.002 ||
      focus.distanceTo(target) > 0.002
    ) {
      progress += 0.08;
      frame = requestAnimationFrame(draw);
    }
  }
  function request() {
    if (!frame && !disposed) frame = requestAnimationFrame(draw);
  }
  function setStep(n, instant = reduced.matches) {
    step = n;
    destination.set(...poses[n].slice(0, 3));
    target.set(...poses[n].slice(3));
    if (host.clientWidth < 420) destination.z -= 0.5;
    if (instant) {
      camera.position.copy(destination);
      focus.copy(target);
    }
    request();
  }
  const observer = new ResizeObserver(() => {
    renderer.setSize(host.clientWidth, host.clientHeight);
    css.setSize(host.clientWidth, host.clientHeight);
    camera.aspect = host.clientWidth / host.clientHeight;
    camera.updateProjectionMatrix();
    setStep(step, true);
  });
  observer.observe(host);
  host.classList.add("three-ready");
  setStep(0, true);
  renderer.domElement.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      for (const object of screens.children) {
        const element = object.element;
        element.removeAttribute("style");
        element.classList.remove("three-surface");
        element.removeAttribute("role");
        element.removeAttribute("tabindex");
        host.append(element);
      }
      renderer.domElement.remove();
      css.domElement.remove();
      host.classList.remove("three-ready");
    },
    { once: true },
  );
  document.addEventListener("visibilitychange", request);
  window.addEventListener("pageshow", request);
  window.addEventListener("pagehide", (event) => {
    if (event.persisted) {
      // A cached history page retains its scene and resumes rendering on pageshow.
      cancelAnimationFrame(frame);
      frame = 0;
      return;
    }
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange", request);
    window.removeEventListener("pageshow", request);
    scene.traverse((object) => object.geometry?.dispose());
    const materials = new Set(
      scene.children.map((object) => object.material).filter(Boolean),
    );
    materials.forEach((material) => material.dispose());
    wood.dispose();
    shadowTexture.dispose();
    renderer.dispose();
  });
  return setStep;
}
