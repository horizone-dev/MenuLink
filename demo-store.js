/** Sample data stays in this browser. Validation also accepts older sample orders. */
const prefix = "menulink.sample.v1.";
const memory = new Map();
export const orderKey = (id) => prefix + "order." + id;
export function read(key, fallback) {
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : (memory.get(key) ?? fallback);
  } catch {
    return memory.get(key) ?? fallback;
  }
}
export function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    memory.delete(key);
    return true;
  } catch {
    memory.set(key, value);
    return false;
  }
}
export function settings() {
  const value = read(prefix + "settings", {});
  return {
    theme: ["Amber", "Forest", "Terracotta", "Midnight"].includes(value?.theme)
      ? value.theme
      : "Amber",
    hidden: Array.isArray(value?.hidden)
      ? value.hidden.filter((id) => ["bowl", "pasta"].includes(id))
      : [],
  };
}
export const saveSettings = (value) => write(prefix + "settings", value);
function validateOrder(value) {
  if (
    !value ||
    typeof value.id !== "string" ||
    !/^[a-z0-9]+$/.test(value.id) ||
    !Number.isFinite(value.time) ||
    Math.abs(value.time) > 8640000000000000 ||
    !["Table 08", "Pickup", "Delivery"].includes(value.mode) ||
    !["New", "Preparing", "Complete"].includes(value.status) ||
    !Array.isArray(value.items) ||
    !value.items.length ||
    !value.items.every(
      (d) =>
        d &&
        ["bowl", "pasta"].includes(d.id) &&
        typeof d.name === "string" &&
        /^[a-zA-Z ]+$/.test(d.name) &&
        Number.isFinite(d.price) &&
        d.price >= 0 &&
        Number.isSafeInteger(d.qty) &&
        Number.isFinite(d.price * d.qty) &&
        d.qty > 0,
    )
  )
    return null;
  const delivery = {};
  for (const field of ["Name", "Phone", "Address"]) {
    const entry = value.delivery?.[field];
    if (typeof entry === "string") delivery[field] = entry.slice(0, 150);
  }
  return { ...value, delivery };
}
export function getOrder(id) {
  const order = validateOrder(read(orderKey(id), null));
  return order?.id === id ? order : null;
}
export function orders() {
  let keys = [...memory.keys()];
  try {
    keys = [...new Set([...Object.keys(localStorage), ...keys])];
  } catch {}
  return keys
    .filter((k) => k.startsWith(orderKey("")))
    .map((k) => getOrder(k.slice(orderKey("").length)))
    .filter(Boolean)
    .sort((a, b) => b.time - a.time);
}
export const isDemoChange = (key) => key?.startsWith(prefix);
export const isOrder = (key) => key?.startsWith(orderKey(""));
