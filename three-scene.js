import { menuScreen, ticket, lines } from "./product.js";
import qr from "./assets/qr.js";
export function initTour() {
  const world = document.querySelector("#world"),
    screen = document.querySelector("#screen"),
    inbox = document.querySelector("#inbox");
  let renderStep = () => {};
  const names = [
    "Scan",
    "Browse",
    "Add items",
    "Place order",
    "At the counter",
  ];
  const steps = document.querySelector("#steps");
  steps.innerHTML = names
    .map(
      (n, i) =>
        `<button data-step="${i}" aria-label="Step ${i + 1}: ${n}">${n}</button>`,
    )
    .join("");
  document.querySelectorAll(".code").forEach((el) => {
    const code = qr(0, "M");
    code.addData(new URL("demo.html?table=08", location.href).href);
    code.make();
    el.innerHTML = code.createSvgTag({
      cellSize: 3,
      margin: 12,
      scalable: true,
    });
  });
  let timer = null;
  let step = -1,
    paused = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function show(n) {
    if (step === n) return;
    step = n;
    world.dataset.step = n;
    renderStep(n);
    document.querySelector("#tour-description").textContent = [
      "Scan Table 08 to open its menu.",
      "Browse the guest menu. Table 08 is already selected.",
      "Add two Garden Bowls. The cart total is AED 76.00.",
      "Place the sample order from the guest menu.",
      "The counter receives Table 08 / 2 Garden Bowls / AED 76.00.",
    ][n];
    const cart = n >= 2 ? { bowl: 2 } : {};
    screen.innerHTML = menuScreen({ cart });
    if (n >= 3)
      screen.innerHTML = ticket({
        mode: "Table 08",
        items: lines(cart),
        status: "Order received",
      });
    inbox.innerHTML =
      n >= 4
        ? ticket({ mode: "Table 08", items: lines(cart), status: "New" })
        : "<p>Orders will appear here</p>";
    steps
      .querySelectorAll("button")
      .forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
  }
  const pause = document.querySelector("#pause");
  const label = () => (pause.textContent = paused ? "Play" : "Pause");
  function play() {
    clearInterval(timer);
    paused = false;
    label();
    timer = setInterval(() => {
      if (step >= 4) {
        clearInterval(timer);
        paused = true;
        label();
        return;
      }
      show(step + 1);
    }, 1800);
  }
  pause.onclick = () => {
    if (paused) play();
    else {
      paused = true;
      clearInterval(timer);
      label();
    }
  };
  label();
  steps.onclick = (e) => {
    if (e.target.dataset.step) {
      paused = true;
      clearInterval(timer);
      label();
      show(Number(e.target.dataset.step));
    }
  };
  document.querySelector("#replay").onclick = () => {
    show(0);
    play();
    document
      .querySelector(".studio-tour")
      .scrollIntoView({ behavior: "instant" });
  };
  window.addEventListener(
    "scroll",
    () => {
      if (paused) return;
      const r = document.querySelector(".studio-tour").getBoundingClientRect();
      show(
        Math.min(
          4,
          Math.max(
            0,
            Math.floor((-r.top / Math.max(1, r.height - innerHeight)) * 5),
          ),
        ),
      );
    },
    { passive: true },
  );
  show(0);
  if (!navigator.connection?.saveData && (navigator.deviceMemory || 8) >= 4) {
    const load = () =>
      import("./scene-renderer.js")
        .then(({ createRestaurantScene }) => {
          try {
            renderStep = createRestaurantScene(world, (n) => {
              paused = true;
              clearInterval(timer);
              label();
              show(n);
            });
            renderStep(step);
          } catch {
            world.classList.remove("three-ready");
          }
        })
        .catch(() => {});
    if ("requestIdleCallback" in window)
      requestIdleCallback(load, { timeout: 1500 });
    else setTimeout(load, 100);
  }
}
