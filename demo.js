import {
  getOrder,
  write,
  settings,
  saveSettings,
  orders as savedOrders,
  orderKey as key,
  isDemoChange,
  isOrder,
} from "./demo-store.js";
import { dishes, lines, menuScreen, ticket, themes } from "./product.js";
const root = document.querySelector("#demo");
const params = new URLSearchParams(location.search);
const counter = params.has("counter");
let mode =
  params.get("table") === "08"
    ? "Table 08"
    : params.get("mode") === "delivery"
      ? "Delivery"
      : "Pickup";
const remote = mode !== "Table 08";
const cart = {};
let category = "All",
  receipt = null,
  audio = null,
  delivery = {};
function chime() {
  if (!audio || audio.state !== "running") return;
  const tone = audio.createOscillator(),
    gain = audio.createGain();
  tone.frequency.value = 740;
  gain.gain.setValueAtTime(0.12, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.35);
  tone.connect(gain).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.36);
}
function render() {
  const active = document.activeElement;
  const focusId = active?.id;
  const focusData =
    active?.dataset &&
    Object.entries(active.dataset).find(([key]) =>
      ["cat", "add", "remove", "available", "next"].includes(key),
    );
  if (receipt && !getOrder(receipt)) {
    receipt = null;
    document.querySelector("#demo-notice").textContent =
      "The saved sample order is unavailable. You can start a new sample order.";
  }
  const prefs = settings();
  for (const id of prefs.hidden) delete cart[id];
  if (counter) {
    const orders = savedOrders();
    root.classList.add("counter-demo");
    root.innerHTML = `<div class="counter-top"><div><p class="workspace-label">OLIVE &amp; OAK / SAMPLE WORKSPACE</p><h1>Counter workspace</h1></div><button id="sound" aria-pressed="${Boolean(audio)}">Sound ${audio ? "on" : "off"}</button></div><div class="order-summary"><span><b>${orders.filter((o) => o.status === "New").length}</b> New</span><span><b>${orders.filter((o) => o.status === "Preparing").length}</b> Preparing</span><span><b>${orders.filter((o) => o.status === "Complete").length}</b> Complete</span></div><h2>Order inbox</h2><div class="counter-inbox">${orders.map((o) => `<section>${ticket(o)}<div class="customer"></div>${o.status !== "Complete" ? `<button data-next="${o.id}">${o.status === "New" ? "Start preparing" : "Complete order"}</button>` : ""}</section>`).join("") || "<p>Place a sample order in the guest menu to see it here.</p>"}</div><div class="counter-settings"><h2>Menu settings</h2><label>Brand colour <select id="theme">${Object.keys(
      themes,
    )
      .map(
        (t) => `<option ${t === prefs.theme ? "selected" : ""}>${t}</option>`,
      )
      .join(
        "",
      )}</select></label>${dishes.map((d) => `<label><input type="checkbox" data-available="${d.id}" ${prefs.hidden.includes(d.id) ? "" : "checked"}> ${d.name} available</label>`).join("")}</div>`;
    root.querySelectorAll(".customer").forEach((el, i) => {
      el.textContent = Object.values(orders[i].delivery || {}).join(" · ");
    });
  } else if (receipt) {
    root.innerHTML = `<h1>Order received</h1>${ticket(getOrder(receipt))}<a href="?counter" target="_blank" rel="noopener">Open counter →</a> <button id="again">Start another order</button>`;
  } else {
    root.innerHTML = `${remote ? `<label>Order method <select id="mode"><option>Pickup</option><option ${mode === "Delivery" ? "selected" : ""}>Delivery</option></select></label>` : ""}${menuScreen({ mode, category, cart, ...prefs })}<form id="order">${mode === "Delivery" ? ["Name", "Phone", "Address"].map((n) => `<label>Sample ${n.toLowerCase()}<input required name="${n}" type="${n === "Phone" ? "tel" : "text"}" maxlength="150"></label>`).join("") : ""}<button class="submit" ${lines(cart).length ? "" : "disabled"}>Place sample order</button></form>`;
    for (const input of root.querySelectorAll("form input"))
      input.value = delivery[input.name] || "";
  }
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  else if (focusData)
    root
      .querySelector("[data-" + focusData[0] + '="' + focusData[1] + '"]')
      ?.focus({ preventScroll: true });
}
root.oninput = (e) => {
  if (e.target.form) {
    e.target.setCustomValidity("");
    delivery[e.target.name] = e.target.value;
  }
};
root.onchange = (e) => {
  const prefs = settings(),
    el = e.target;
  if (el.id === "mode") mode = el.value;
  else if (el.id === "theme") prefs.theme = el.value;
  else if (el.dataset.available) {
    const id = el.dataset.available;
    prefs.hidden = prefs.hidden.filter((v) => v !== id);
    if (!el.checked) prefs.hidden.push(id);
  } else return;
  if (counter) saveSettings(prefs);
  render();
};
root.onclick = async (e) => {
  const b = e.target.closest("button");
  if (!b || b.form) return;
  const { cat, add, remove, next } = b.dataset;
  if (cat) category = cat;
  if (add) cart[add] = (cart[add] || 0) + 1;
  if (remove) cart[remove] = Math.max(0, (cart[remove] || 0) - 1);
  if (next) {
    const o = getOrder(next);
    if (!o) {
      render();
      return;
    }
    o.status = o.status === "New" ? "Preparing" : "Complete";
    write(key(next), o);
  }
  if (b.id === "again") {
    receipt = null;
    delivery = {};
  }
  if (b.id === "sound") {
    try {
      if (audio) {
        await audio.close();
        audio = null;
      } else {
        const Audio = window.AudioContext || window.webkitAudioContext;
        audio = new Audio();
        await audio.resume();
        chime();
      }
    } catch {
      audio = null;
      document.querySelector("#demo-notice").textContent =
        "Sound could not start. Check your browser sound permissions.";
    }
  }
  render();
};
root.onsubmit = (e) => {
  e.preventDefault();
  for (const input of e.target.querySelectorAll("input[required]")) {
    input.setCustomValidity(
      input.value.trim()
        ? ""
        : "Enter a sample " + input.name.toLowerCase() + ".",
    );
  }
  if (!e.target.reportValidity()) return;
  const items = lines(cart).filter((d) => !settings().hidden.includes(d.id));
  if (!items.length) {
    render();
    return;
  }
  receipt = Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  const order = {
    id: receipt,
    time: Date.now(),
    mode,
    items,
    status: "New",
    delivery:
      mode === "Delivery"
        ? Object.fromEntries(
            [...new FormData(e.target)].map(([name, value]) => [
              name,
              value.trim(),
            ]),
          )
        : {},
  };
  const persisted = write(key(receipt), order);
  for (const id in cart) delete cart[id];
  render();
  const heading = root.querySelector("h1");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus();
  if (!persisted)
    document.querySelector("#demo-notice").textContent =
      "Browser storage is unavailable. This sample order is kept for this page session.";
};
window.addEventListener("storage", (e) => {
  if (!isDemoChange(e.key)) return;
  if (
    counter &&
    isOrder(e.key) &&
    !e.oldValue &&
    getOrder(e.key.slice(key("").length))
  ) {
    chime();
    document.querySelector("#demo-notice").textContent =
      "New sample order received.";
  }
  render();
});
render();
