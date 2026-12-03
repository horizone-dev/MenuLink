import {
  getOrder,
  write,
  settings,
  saveSettings,
  orders,
  orderKey,
  isDemoChange,
  isOrder,
} from "./demo-store.js";
import { lines } from "./product.js";
import {
  navigation,
  guestMenu,
  foodResults,
  confirmation,
  workspace,
} from "./demo-ui.js";
const root = document.querySelector("#demo"),
  notice = document.querySelector("#demo-notice");
const params = new URLSearchParams(location.search),
  counter = params.has("counter");
const state = {
  mode:
    params.get("table") === "08"
      ? "Table 08"
      : params.get("mode") === "delivery"
        ? "Delivery"
        : "Pickup",
  cart: {},
  category: "All",
  search: "",
  receipt: null,
  delivery: {},
  submitting: false,
  view: params.get("view") === "menu" ? "menu" : "orders",
  status: "All",
};
let audio = null;
let noticeTimer;
function announce(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => {
    notice.textContent = "";
  }, 6000);
}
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
// Preserve keyboard position when replacing panels. Search updates only its results.
function render() {
  const active = document.activeElement,
    focusId = active?.id;
  const focusData =
    active?.dataset &&
    Object.entries(active.dataset).find(([key]) =>
      [
        "cat",
        "add",
        "remove",
        "cartAdd",
        "cartRemove",
        "available",
        "next",
        "status",
        "method",
        "view",
      ].includes(key),
    );
  const prefs = settings();
  for (const id of prefs.hidden) delete state.cart[id];
  if (state.receipt && !getOrder(state.receipt)) {
    state.receipt = null;
    announce(
      "The saved sample order is unavailable. Start another sample order.",
    );
  }
  document.querySelector("#demo-navigation").innerHTML = navigation(
    counter,
    state.mode,
  );
  root.className = counter
    ? "counter-demo"
    : state.receipt
      ? "receipt-demo"
      : "guest-demo";
  root.innerHTML = counter
    ? workspace(state, prefs, orders(), audio)
    : state.receipt
      ? confirmation(getOrder(state.receipt))
      : guestMenu(state, prefs);
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  else if (focusData) {
    const attribute = focusData[0].replace(
      /[A-Z]/g,
      (m) => "-" + m.toLowerCase(),
    );
    root
      .querySelector(
        "[data-" + attribute + '="' + CSS.escape(focusData[1]) + '"]',
      )
      ?.focus({ preventScroll: true });
  }
}
function updateURL() {
  const query = new URLSearchParams();
  if (counter) {
    query.set("counter", "");
    if (state.view === "menu") query.set("view", "menu");
  } else if (state.mode === "Table 08") query.set("table", "08");
  else if (state.mode === "Delivery") query.set("mode", "delivery");
  history.replaceState(
    null,
    "",
    location.pathname + (query.size ? "?" + query.toString() : ""),
  );
}
root.oninput = (e) => {
  const input = e.target;
  if (input.id === "menu-search") {
    state.search = input.value;
    root.querySelector(".menu-results").innerHTML = foodResults(
      state,
      settings(),
    );
    return;
  }
  if (input.form) {
    state.delivery[input.name] = input.value;
    input.setCustomValidity("");
    input.removeAttribute("aria-invalid");
    const error = document.getElementById("error-" + input.name);
    if (error) error.textContent = "";
  }
};
root.onchange = (e) => {
  const el = e.target,
    prefs = settings();
  if (el.id === "theme") prefs.theme = el.value;
  else if (el.dataset.available) {
    prefs.hidden = prefs.hidden.filter((id) => id !== el.dataset.available);
    if (!el.checked) prefs.hidden.push(el.dataset.available);
  } else return;
  saveSettings(prefs);
  render();
  announce("Sample menu updated in this browser.");
};
root.onclick = async (e) => {
  const b = e.target.closest("button,[data-view],[data-action]");
  if (!b || b.type === "submit") return;
  const {
    cat,
    add,
    remove,
    cartAdd,
    cartRemove,
    next,
    method,
    status,
    view,
    action,
  } = b.dataset;
  if (view) {
    e.preventDefault();
    state.view = view;
    updateURL();
  }
  if (method) {
    state.mode = method;
    updateURL();
  }
  if (cat) state.category = cat;
  const addId = add || cartAdd,
    removeId = remove || cartRemove;
  if (addId) {
    state.cart[addId] = (state.cart[addId] || 0) + 1;
    announce("Dish added to your sample order.");
  }
  if (removeId) {
    state.cart[removeId] = Math.max(0, (state.cart[removeId] || 0) - 1);
    announce("Sample order quantity updated.");
  }
  if (status) state.status = status;
  if (action === "clear-search") {
    state.search = "";
    state.category = "All";
  }
  if (action === "review-order") {
    e.preventDefault();
    root
      .querySelector("#cart")
      .scrollIntoView({
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
        block: "start",
      });
    root.querySelector("#cart h2").setAttribute("tabindex", "-1");
    root.querySelector("#cart h2").focus({ preventScroll: true });
    return;
  }
  if (next) {
    const order = getOrder(next);
    if (
      order &&
      order.status === b.dataset.expected &&
      order.status !== "Complete"
    ) {
      order.status = order.status === "New" ? "Preparing" : "Complete";
      write(orderKey(next), order);
      announce("Sample order moved to " + order.status.toLowerCase() + ".");
    }
  }
  if (b.id === "again") {
    state.receipt = null;
    state.delivery = {};
  }
  if (b.id === "sound") {
    try {
      if (audio) {
        await audio.close();
        audio = null;
        announce("New-order sound off.");
      } else {
        const Audio = window.AudioContext || window.webkitAudioContext;
        audio = new Audio();
        await audio.resume();
        chime();
        announce("Sound enabled. A sample tone has played.");
      }
    } catch {
      audio = null;
      announce("Sound could not start. Check your browser sound permissions.");
    }
  }
  render();
};
root.onsubmit = async (e) => {
  e.preventDefault();
  if (state.submitting) return;
  let firstInvalid = null;
  for (const input of e.target.querySelectorAll("input[required]")) {
    const message = input.value.trim()
      ? ""
      : "Enter a sample " + input.name.toLowerCase() + ".";
    input.setCustomValidity(message);
    input.setAttribute("aria-invalid", String(Boolean(message)));
    document.getElementById("error-" + input.name).textContent = message;
    if (message && !firstInvalid) firstInvalid = input;
  }
  if (firstInvalid) {
    announce("Complete the highlighted sample delivery details.");
    firstInvalid.focus();
    return;
  }
  const items = lines(state.cart).filter(
    (d) => !settings().hidden.includes(d.id),
  );
  if (!items.length) {
    render();
    return;
  }
  const delivery =
    state.mode === "Delivery"
      ? Object.fromEntries(
          [...new FormData(e.target)].map(([name, value]) => [
            name,
            value.trim(),
          ]),
        )
      : {};
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 9),
    order = {
      id,
      time: Date.now(),
      mode: state.mode,
      items,
      status: "New",
      delivery,
    };
  state.submitting = true;
  render();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  const persisted = write(orderKey(id), order);
  state.receipt = id;
  state.cart = {};
  state.submitting = false;
  render();
  const heading = root.querySelector("h1");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus();
  announce(
    persisted
      ? "Sample order received. Open the counter demo to follow its progress."
      : "Browser storage is unavailable. This sample order is kept for this page session.",
  );
};
window.addEventListener("storage", (e) => {
  if (e.key !== null && !isDemoChange(e.key)) return;
  if (
    counter &&
    isOrder(e.key) &&
    !e.oldValue &&
    getOrder(e.key.slice(orderKey("").length))
  ) {
    chime();
    announce("New sample order received.");
  }
  render();
});
render();
