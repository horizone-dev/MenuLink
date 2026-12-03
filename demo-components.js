/** Small shared primitives for the restaurant and counter interfaces. */
export const escapeHTML = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const paths = {
  arrow: '<path d="M7 17 17 7M7 7h10v10"/>',
  back: '<path d="m12 5-7 7 7 7M5 12h14"/>',
  bag: '<path d="M6 7h12l2 14H4L6 7Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  table: '<path d="M4 8h16M6 8v12M18 8v12M8 4h8v4H8zM6 15h12"/>',
  pickup: '<path d="M4 9h16v11H4zM3 9l2-5h14l2 5M9 20v-7h6v7"/>',
  delivery:
    '<path d="M3 6h11v11H3zM14 10h4l3 4v3h-7"/><circle cx="7" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  counter:
    '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4M7 8h4M7 12h10"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  plus: '<path d="M5 12h14M12 5v14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  settings:
    '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  menu: '<path d="M4 5h16M4 12h16M4 19h10"/>',
  receipt:
    '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 7h6M9 11h6"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
};
export function icon(name) {
  return (
    '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (paths[name] || paths.menu) +
    "</svg>"
  );
}
export function emptyState(title, description, action = "", symbol = "bag") {
  return (
    '<div class="ui-empty"><span class="empty-symbol">' +
    icon(symbol) +
    "</span><h3>" +
    escapeHTML(title) +
    "</h3><p>" +
    escapeHTML(description) +
    "</p>" +
    action +
    "</div>"
  );
}
export function segmented(items, label) {
  return (
    '<div class="ui-segmented" role="group" aria-label="' +
    escapeHTML(label) +
    '">' +
    items
      .map(
        (item) =>
          '<button type="button" class="' +
          (item.active ? "active" : "") +
          '" ' +
          item.attribute +
          '="' +
          escapeHTML(item.value) +
          '" aria-pressed="' +
          item.active +
          '">' +
          (item.icon ? icon(item.icon) : "") +
          "<span>" +
          escapeHTML(item.label) +
          "</span>" +
          (item.count !== undefined ? "<b>" + item.count + "</b>" : "") +
          "</button>",
      )
      .join("") +
    "</div>"
  );
}
export function restaurantPhoto() {
  return '<picture><source type="image/avif" srcset="assets/photos/restaurant-400.avif 400w, assets/photos/restaurant-800.avif 800w, assets/photos/restaurant-1400.avif 1400w" sizes="(max-width: 600px) 100vw, 1200px"><source type="image/webp" srcset="assets/photos/restaurant-400.webp 400w, assets/photos/restaurant-800.webp 800w, assets/photos/restaurant-1400.webp 1400w" sizes="(max-width: 600px) 100vw, 1200px"><img src="assets/restaurant.jpg" alt="A restaurant server presenting freshly prepared dishes" width="1400" height="933" fetchpriority="high"></picture>';
}
