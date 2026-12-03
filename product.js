export function dishPicture(id, tour = false) {
  const sizes = tour ? "54px" : "(max-width: 600px) 72px, 90px";
  return `<picture><source type="image/avif" srcset="assets/photos/${id}-160.avif 160w, assets/photos/${id}-400.avif 400w, assets/photos/${id}-620.avif 620w" sizes="${sizes}"><source type="image/webp" srcset="assets/photos/${id}-160.webp 160w, assets/photos/${id}-400.webp 400w, assets/photos/${id}-620.webp 620w" sizes="${sizes}"><img src="assets/${id}.jpg" alt="" width="620" height="413" loading="lazy" decoding="async"></picture>`;
}
export const dishes = [
  {
    id: "bowl",
    name: "Garden Bowl",
    category: "Bowls",
    description: "Seasonal greens, avocado & olives",
    price: 38,
  },
  {
    id: "pasta",
    name: "Signature Pasta",
    category: "Pasta",
    description: "Tomato, herbs & parmesan",
    price: 46,
  },
];
export const money = (value) => "AED " + value.toFixed(2);
export const themes = {
  Amber: "#A84620",
  Forest: "#235541",
  Terracotta: "#994a32",
  Midnight: "#283e58",
};
export function lines(cart) {
  return dishes
    .filter((d) => cart[d.id] > 0)
    .map((d) => ({ ...d, qty: cart[d.id] }));
}
export function total(items) {
  return items.reduce((sum, d) => sum + d.qty * d.price, 0);
}
export function menuScreen({
  cart = {},
  category = "All",
  mode = "Table 08",
  hidden = [],
  theme = "Amber",
  tour = false,
}) {
  const items = lines(cart);
  return `<section class="restaurant" style="--brand:${themes[theme]}"><header><small>RESTAURANT MENU</small><strong>Olive &amp; Oak</strong><span>${mode}</span></header>
  <div class="menu-body"><h3>Our menu</h3><div class="chips">${["All", "Bowls", "Pasta"].map((c) => `<button data-cat="${c}" aria-pressed="${c === category}">${c}</button>`).join("")}</div>
  ${
    dishes
      .filter(
        (d) =>
          !hidden.includes(d.id) &&
          (category === "All" || d.category === category),
      )
      .map(
        (d) =>
          `<article class="dish">${dishPicture(d.id, tour)}<div><strong>${d.name}</strong><p class="dish-description">${d.description}</p><small>${money(d.price)}</small></div><button aria-label="Add ${d.name}" data-add="${d.id}">+</button></article>`,
      )
      .join("") || "<p>No dishes available in this category.</p>"
  }
  ${items.map((d) => `<div class="cart-line"><button aria-label="Remove one ${d.name}" data-remove="${d.id}">−</button> ${d.qty} × ${d.name}</div>`).join("")}
  <div class="basket"><span>Cart · ${items.reduce((n, d) => n + d.qty, 0)}</span><b>${money(total(items))}</b></div><small>Sample order</small></div></section>`;
}
const escapeHTML = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
export function ticket(order) {
  return `<article class="ticket"><small>Sample order</small><h3>${escapeHTML(order.mode)}</h3><span class="status">${escapeHTML(order.status)}</span>${order.items.map((d) => `<p>${d.qty} × ${escapeHTML(d.name)} <b>${money(d.qty * d.price)}</b></p>`).join("")}<footer>Total <b>${money(total(order.items))}</b></footer></article>`;
}
