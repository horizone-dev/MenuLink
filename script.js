import { SITE_CONFIG } from "./site-config.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const reduceMotion = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

// Progressive enhancement. The page remains usable with no WebGL.
$("#year").textContent = String(new Date().getFullYear());

const menuToggle = $(".mobile-menu-toggle");
const mobileNav = $("#mobile-nav");
function closeMobileNav() {
  if (!mobileNav) return;
  mobileNav.hidden = true;
  menuToggle?.setAttribute("aria-expanded", "false");
  menuToggle?.setAttribute("aria-label", "Open navigation");
}
menuToggle?.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  mobileNav.hidden = isOpen;
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute(
    "aria-label",
    isOpen ? "Open navigation" : "Close navigation",
  );
});
$$(".mobile-nav a").forEach((link) =>
  link.addEventListener("click", closeMobileNav),
);
window.addEventListener(
  "resize",
  () => {
    if (window.innerWidth > 900) closeMobileNav();
  },
  { passive: true },
);

if (!reduceMotion && "IntersectionObserver" in window) {
  const appear = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.1, rootMargin: "0px 0px -35px 0px" },
  );
  $$(".reveal").forEach((el) => appear.observe(el));
} else {
  $$(".reveal").forEach((el) => el.classList.add("is-visible"));
}

const icons = {
  menu: '<path d="M4 6h16M4 12h16M4 18h10"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v4h-3M14 21h4M21 21h-1"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7"/>',
  printer:
    '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6zM18 12h.01"/>',
  shield:
    '<path d="m12 22 0 0C5 19 4 15 4 10V5l8-3 8 3v5c0 5-1 9-8 12Z"/><path d="m9 12 2 2 4-4"/>',
  receipt:
    '<path d="M4 3h16v18l-4-2-4 2-4-2-4 2V3Z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
  truck:
    '<path d="M3 6h12v11H3zM15 10h4l3 4v3h-7z"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  sliders:
    '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="#fff"/><circle cx="16" cy="17" r="3" fill="#fff"/>',
  sparkles:
    '<path d="m12 2 2.1 6.9L21 11l-6.9 2.1L12 20l-2.1-6.9L3 11l6.9-2.1L12 2ZM19 18l.7 1.3L21 20l-1.3.7L19 22l-.7-1.3L17 20l1.3-.7L19 18Z"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 16a6 6 0 0 1 7 0M12 20h.01"/>',
};
let catalog = [];
let activeFilter = "all";
const featureGrid = $("#features-grid");
const filterButtons = $$(".filter-btn");
function featureTile(feature) {
  const card = document.createElement("article");
  card.className =
    "feature-item" + (feature.status === "planned" ? " feature-planned" : "");
  const icon = document.createElement("div");
  icon.className = "feature-icon";
  icon.setAttribute("aria-hidden", "true");
  icon.innerHTML = `<svg viewBox="0 0 24 24">${icons[feature.icon] || icons.menu}</svg>`;
  const title = document.createElement("h3");
  title.textContent = feature.title;
  const description = document.createElement("p");
  description.textContent = feature.description;
  card.append(icon, title, description);
  return card;
}
function drawFeatures() {
  featureGrid.replaceChildren();
  const filtered = catalog.filter(
    (feature) => activeFilter === "all" || feature.status === activeFilter,
  );
  if (!filtered.length) {
    const empty = document.createElement("p");
    empty.textContent = "No features in this category yet.";
    featureGrid.append(empty);
  } else {
    featureGrid.append(...filtered.map(featureTile));
  }
}
filterButtons.forEach((button) =>
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    filterButtons.forEach((b) => {
      const current = b === button;
      b.classList.toggle("active", current);
      b.setAttribute("aria-pressed", String(current));
    });
    drawFeatures();
  }),
);
fetch(SITE_CONFIG.featureManifestUrl)
  .then((response) => {
    if (!response.ok) throw new Error(`Catalog HTTP ${response.status}`);
    return response.json();
  })
  .then((features) => {
    if (
      !Array.isArray(features) ||
      !features.every(
        (f) =>
          typeof f.title === "string" &&
          typeof f.description === "string" &&
          ["built", "planned"].includes(f.status),
      )
    )
      throw new Error("Invalid catalog data");
    catalog = features.filter((f) => f.status === "built");
    drawFeatures();
  })
  .catch(() => {
    featureGrid.textContent =
      "The feature catalog could not load. Please refresh the page.";
  });

import { initTour } from "./three-scene.js";
initTour();
$("#contact-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  if (!form.reportValidity() || form.elements.website.value) return;
  const data = new FormData(form);
  const message = [
    "Hello MenuLink, " + data.get("intent") + ".",
    "Name: " + data.get("name"),
    "Restaurant: " + data.get("restaurant"),
    "Email: " + data.get("email"),
    data.get("note"),
  ]
    .filter(Boolean)
    .join("\n");
  window.open(
    "https://wa.me/" +
      SITE_CONFIG.whatsappNumber +
      "?text=" +
      encodeURIComponent(message),
    "_blank",
    "noopener",
  );
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMobileNav();
    menuToggle?.focus();
  }
});

import { ticket, lines } from "./product.js";
const counterPreview = document.querySelector("#counter-preview");
if (counterPreview)
  counterPreview.innerHTML = ticket({
    mode: "Table 08",
    items: lines({ bowl: 2 }),
    status: "New",
  });
