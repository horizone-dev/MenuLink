/** Shared WebGL implementation for OffscreenCanvas and the main-thread fallback. */
import * as THREE from "three";
import { meshes } from "./scene-layout.js";

async function response(url) {
  const result = await fetch(url);
  if (!result.ok) throw Error("Scene resource unavailable");
  return result;
}
async function textureImage(url) {
  if (typeof document !== "undefined") {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }
  return createImageBitmap(await (await response(url)).blob(), {
    imageOrientation: "flipY",
    premultiplyAlpha: "none",
    colorSpaceConversion: "none",
  });
}
export async function createGraphics(canvas, urls) {
  const [metadata, binary, woodImage, shadowImage] = await Promise.all([
    response(urls.metadata).then((r) => r.json()),
    response(urls.geometry).then((r) => r.arrayBuffer()),
    textureImage(urls.wood),
    textureImage(urls.shadow),
  ]);
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "low-power",
  });
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 40);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x79543c, 1.8));
  const key = new THREE.DirectionalLight(0xffffff, 2.5);
  key.position.set(-3, 5, 6);
  scene.add(key);
  const wood = new THREE.Texture(woodImage);
  wood.colorSpace = THREE.SRGBColorSpace;
  wood.needsUpdate = true;
  const shadowTexture = new THREE.Texture(shadowImage);
  shadowTexture.needsUpdate = true;
  const materials = {
    wood: new THREE.MeshStandardMaterial({ map: wood, roughness: 0.72 }),
    metal: new THREE.MeshStandardMaterial({
      color: 0x786553,
      metalness: 0.7,
      roughness: 0.25,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x30251f,
      metalness: 0.4,
      roughness: 0.3,
    }),
    ivory: new THREE.MeshStandardMaterial({ color: 0xfff5e6, roughness: 0.5 }),
    scan: new THREE.MeshBasicMaterial({ color: 0xf3a15b }),
    shadow: new THREE.MeshBasicMaterial({
      map: shadowTexture,
      transparent: true,
      depthWrite: false,
    }),
  };
  const geometries = new Map();
  for (const [name, entry] of Object.entries(metadata.geometries)) {
    const geometry = new THREE.BufferGeometry();
    for (const [attribute, settings] of Object.entries(entry.attributes)) {
      geometry.setAttribute(
        attribute,
        new THREE.BufferAttribute(
          new Float32Array(binary, settings.offset, settings.length),
          settings.itemSize,
        ),
      );
    }
    geometry.groups = entry.groups;
    geometry.boundingSphere = new THREE.Sphere(
      new THREE.Vector3(...entry.sphere.center),
      entry.sphere.radius,
    );
    geometry.boundingBox = new THREE.Box3(
      new THREE.Vector3(...entry.box.min),
      new THREE.Vector3(...entry.box.max),
    );
    geometries.set(name, geometry);
  }
  const objects = new Map();
  for (const definition of meshes) {
    const object = new THREE.Mesh(
      geometries.get(definition.size.join(",")),
      materials[definition.material],
    );
    object.position.set(...definition.position);
    object.rotation.z = definition.rotationZ || 0;
    scene.add(object);
    objects.set(definition.id, object);
  }
  function shadow(x, z, width, depth) {
    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      materials.shadow,
    );
    plane.rotation.x = -Math.PI / 2;
    plane.position.set(x, -1.107, z);
    scene.add(plane);
    return plane;
  }
  shadow(0.52, 0.14, 1.8, 0.7);
  shadow(-0.86, 0.12, 1.5, 0.9);
  const counterShadow = shadow(2.8, -0.6, 1.4, 0.9);
  let size = "";
  function cameraFrame(frame) {
    const nextSize = [frame.width, frame.height, frame.pixelRatio].join(",");
    if (size !== nextSize) {
      renderer.setDrawingBufferSize(
        frame.width,
        frame.height,
        frame.pixelRatio,
      );
      size = nextSize;
    }
    camera.aspect = frame.width / frame.height;
    camera.updateProjectionMatrix();
    camera.position.set(...frame.eye);
    camera.lookAt(...frame.focus);
  }
  function render(frame) {
    cameraFrame(frame);
    for (const definition of meshes)
      if (definition.counter)
        objects.get(definition.id).visible = frame.step === 4;
    counterShadow.visible = frame.step === 4;
    const scan = objects.get("scan");
    scan.visible = frame.step === 1;
    scan.position.y = -0.45 + Math.sin(frame.progress) * 0.4;
    objects.get("phone").rotation.y = frame.step === 1 ? -0.07 : 0;
    renderer.render(scene, camera);
  }
  async function prepare(frame) {
    cameraFrame(frame);
    renderer.initTexture(wood);
    renderer.initTexture(shadowTexture);
    // Lighting and all material variants are configured before asynchronous compilation.
    await renderer.compileAsync(scene, camera);
    render(frame);
  }
  function dispose() {
    const resources = new Set();
    scene.traverse((object) => {
      if (object.geometry) resources.add(object.geometry);
    });
    resources.forEach((resource) => resource.dispose());
    Object.values(materials).forEach((material) => material.dispose());
    wood.dispose();
    shadowTexture.dispose();
    woodImage.close?.();
    shadowImage.close?.();
    renderer.dispose();
  }
  return { prepare, render, dispose };
}
