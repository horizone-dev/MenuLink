import {
  dishes,
  lines,
  total,
  money,
  themes,
  dishPicture,
  ticket,
} from "./product.js";
import {
  escapeHTML as e,
  icon,
  emptyState,
  segmented,
  restaurantPhoto,
} from "./demo-components.js";

export function navigation(counter, mode) {
  return (
    '<a class="demo-logo" href="./" title="MenuLink homepage"><span class="brand-icon" aria-hidden="true"><svg viewBox="0 0 36 36" fill="none"><rect x="2" y="2" width="32" height="32" rx="11" fill="#E6A06F"/><path d="M10 23V13.7c0-1.7 1.4-3 3-3h2.2a3 3 0 0 1 3 3v9.3m0-6.8a3 3 0 0 1 3-3h2a3 3 0 0 1 3 3V23" stroke="#0B1111" stroke-width="2.6" stroke-linecap="round"/></svg></span><span>menu<span class="wordmark-accent">link</span><span class="wordmark-period">.</span></span></a><nav class="app-nav" aria-label="Demo navigation"><a href="demo.html?table=08" ' +
    (!counter && mode === "Table 08" ? 'aria-current="page"' : "") +
    ">" +
    icon("table") +
    'Dine-in</a><a href="demo.html" ' +
    (!counter && mode !== "Table 08" ? 'aria-current="page"' : "") +
    ">" +
    icon("pickup") +
    'Pickup & delivery</a><a href="demo.html?counter" ' +
    (counter ? 'aria-current="page"' : 'target="_blank" rel="noopener"') +
    ">" +
    icon("counter") +
    'Counter</a></nav><a class="ui-button ui-button-quiet demo-book" href="./#contact">Book a demo ' +
    "</a>"
  );
}
function quantity(id, qty, cart = false) {
  const prefix = cart ? "cart-" : "";
  return (
    '<div class="quantity-control" aria-label="Quantity for ' +
    e(dishes.find((d) => d.id === id).name) +
    '"><button type="button" data-' +
    prefix +
    'remove="' +
    id +
    '" aria-label="Remove one ' +
    e(dishes.find((d) => d.id === id).name) +
    '">' +
    icon("minus") +
    "</button><span>" +
    qty +
    '</span><button type="button" data-' +
    prefix +
    'add="' +
    id +
    '" aria-label="Add ' +
    e(dishes.find((d) => d.id === id).name) +
    '">' +
    icon("plus") +
    "</button></div>"
  );
}
// Cover crops need enough pixels for the image height as well as card width.
function foodPhoto(id) {
  return (
    '<picture><source type="image/avif" srcset="assets/photos/' +
    id +
    "-160.avif 160w, assets/photos/" +
    id +
    "-400.avif 400w, assets/photos/" +
    id +
    '-620.avif 620w" sizes="(max-width: 600px) 320px, 420px"><source type="image/webp" srcset="assets/photos/' +
    id +
    "-160.webp 160w, assets/photos/" +
    id +
    "-400.webp 400w, assets/photos/" +
    id +
    '-620.webp 620w" sizes="(max-width: 600px) 320px, 420px"><img src="assets/' +
    id +
    '.jpg" alt="" width="620" height="413" loading="lazy" decoding="async"></picture>'
  );
}
export function foodResults(state, prefs) {
  const query = state.search.trim().toLowerCase();
  const filtered = dishes.filter(
    (d) =>
      !prefs.hidden.includes(d.id) &&
      (state.category === "All" || state.category === d.category) &&
      (!query || (d.name + " " + d.description).toLowerCase().includes(query)),
  );
  if (!filtered.length && prefs.hidden.length === dishes.length)
    return emptyState(
      "Menu currently unavailable",
      "All sample dishes are unavailable. Adjust availability in the counter demo.",
      '<a class="ui-button ui-button-quiet" href="demo.html?counter&view=menu" target="_blank" rel="noopener">Open menu settings</a>',
      "menu",
    );
  if (!filtered.length)
    return emptyState(
      "No dishes found",
      "Try another search or choose a different category.",
      '<button type="button" class="ui-button ui-button-quiet" data-action="clear-search">Reset search</button>',
      "search",
    );
  return (
    '<div class="food-grid ' +
    (filtered.length === 1 ? "single" : "") +
    '">' +
    filtered
      .map(
        (d) =>
          '<article class="dish food-card">' +
          foodPhoto(d.id) +
          '<div class="food-card-content"><div class="food-card-title"><h3>' +
          d.name +
          "</h3><strong>" +
          money(d.price) +
          "</strong></div><p>" +
          d.description +
          '</p><div class="food-card-action">' +
          (state.cart[d.id] > 0
            ? quantity(d.id, state.cart[d.id])
            : '<button class="ui-button add-dish" type="button" data-add="' +
              d.id +
              '" aria-label="Add to order: ' +
              d.name +
              '">' +
              icon("plus") +
              "Add to order</button>") +
          "</div></div></article>",
      )
      .join("") +
    "</div>"
  );
}
function checkout(state) {
  const fields =
    state.mode === "Delivery"
      ? '<div class="checkout-fields">' +
        ["Name", "Phone", "Address"]
          .map(
            (name) =>
              '<label for="delivery-' +
              name +
              '">Sample ' +
              name.toLowerCase() +
              '<input id="delivery-' +
              name +
              '" name="' +
              name +
              '" type="' +
              (name === "Phone" ? "tel" : "text") +
              '" autocomplete="off" maxlength="150" required value="' +
              e(state.delivery[name] || "") +
              '" aria-describedby="error-' +
              name +
              '"><span class="field-error" id="error-' +
              name +
              '"></span></label>',
          )
          .join("") +
        "</div>"
      : '<p class="checkout-context">' +
        icon(state.mode === "Table 08" ? "table" : "pickup") +
        (state.mode === "Table 08"
          ? "Sample dine-in order for Table 08"
          : "Sample pickup order") +
        "</p>";
  return (
    '<form id="order" novalidate><div id="checkout"><h3>Checkout</h3>' +
    fields +
    '<button class="ui-button ui-button-primary submit" type="submit" ' +
    (!lines(state.cart).length || state.submitting ? "disabled" : "") +
    ' aria-busy="' +
    state.submitting +
    '">' +
    (state.submitting
      ? '<span class="ui-spinner"></span>Placing sample order'
      : "Place sample order ") +
    '</button><p class="checkout-fineprint">Interactive demonstration · Sample order</p></div></form>'
  );
}
function cartPanel(state) {
  const items = lines(state.cart),
    count = items.reduce((sum, d) => sum + d.qty, 0);
  return (
    '<aside class="cart-panel" id="cart" aria-label="Your sample order"><div class="panel-heading"><h2>' +
    icon("bag") +
    'Your order</h2><span class="count-badge">' +
    count +
    '</span></div><div class="cart-items">' +
    (items.length
      ? items
          .map(
            (d) =>
              '<div class="cart-item"><div><strong>' +
              d.name +
              "</strong><small>" +
              money(d.price) +
              " each</small>" +
              quantity(d.id, d.qty, true) +
              "</div><b>" +
              money(d.qty * d.price) +
              "</b></div>",
          )
          .join("")
      : emptyState(
          "Your order is empty",
          "Add a dish from the menu to begin.",
        )) +
    '</div><div class="basket order-total"><span>Order total</span><b>' +
    money(total(items)) +
    "</b></div>" +
    checkout(state) +
    "</aside>"
  );
}
export function guestMenu(state, prefs) {
  const methods = [
    { value: "Table 08", label: "Dine-in", icon: "table" },
    { value: "Pickup", label: "Pickup", icon: "pickup" },
    { value: "Delivery", label: "Delivery", icon: "delivery" },
  ];
  const count = lines(state.cart).reduce((sum, d) => sum + d.qty, 0);
  return (
    '<div class="demo-content"><section class="restaurant guest-restaurant" style="--brand:' +
    themes[prefs.theme] +
    '"><header class="restaurant-cover">' +
    restaurantPhoto() +
    '<div class="cover-shade"></div><div class="restaurant-identity"><span class="restaurant-monogram">O<span>&</span>O</span><div><p>THE RESTAURANT DEMO</p><h1>Olive & Oak</h1><span class="restaurant-context">' +
    icon(state.mode === "Table 08" ? "table" : state.mode.toLowerCase()) +
    (state.mode === "Table 08" ? "Table 08" : state.mode + " menu") +
    '</span></div></div></header><div class="guest-layout"><section class="menu-panel" aria-labelledby="menu-title"><div class="menu-heading"><div><p class="ui-eyebrow">FRESH FROM THE MENU</p><h2 id="menu-title">Choose something good.</h2></div></div>' +
    segmented(
      methods.map((m) => ({
        ...m,
        active: state.mode === m.value,
        attribute: "data-method",
      })),
      "Order method",
    ) +
    '<div class="menu-toolbar"><label class="search-field" for="menu-search">' +
    icon("search") +
    '<input id="menu-search" type="search" value="' +
    e(state.search) +
    '" autocomplete="off" aria-label="Search the sample menu" placeholder="Search dishes or ingredients"></label><div class="category-tabs" role="group" aria-label="Menu categories">' +
    ["All", "Bowls", "Pasta"]
      .map(
        (c) =>
          '<button type="button" data-cat="' +
          c +
          '" aria-pressed="' +
          (c === state.category) +
          '" class="' +
          (c === state.category ? "active" : "") +
          '">' +
          c +
          "</button>",
      )
      .join("") +
    '</div></div><div class="menu-results">' +
    foodResults(state, prefs) +
    "</div></section>" +
    cartPanel(state) +
    "</div></section></div>" +
    (count
      ? '<div class="mobile-cart" style="--ui-accent:' +
        themes[prefs.theme] +
        '"><a href="#cart" class="ui-button" data-action="review-order"><span>' +
        icon("bag") +
        "Review order <b>" +
        count +
        "</b></span><strong>" +
        money(total(lines(state.cart))) +
        " " +
        icon("chevron") +
        "</strong></a></div>"
      : "")
  );
}
export function confirmation(order) {
  const steps = ["New", "Preparing", "Complete"];
  const progress = steps.indexOf(order.status);
  return (
    '<div class="confirmation-page"><a class="ui-back" href="demo.html' +
    (order.mode === "Table 08"
      ? "?table=08"
      : order.mode === "Delivery"
        ? "?mode=delivery"
        : "") +
    '">' +
    icon("back") +
    'Back to the menu</a><section class="confirmation-heading"><span class="success-symbol">' +
    icon("check") +
    '</span><p class="ui-eyebrow">SAMPLE ORDER #' +
    e(order.id.slice(-6).toUpperCase()) +
    '</p><h1>Sample order received.</h1><p>Follow its progress in the counter demo in another tab of this browser.</p></section><div class="confirmation-grid"><section class="confirmation-summary" data-state="' +
    e(order.status) +
    '">' +
    ticket(order) +
    '</section><section class="confirmation-progress"><h2>Order progress</h2><ol>' +
    steps
      .map(
        (status, index) =>
          '<li class="' +
          (index <= progress ? "reached" : "") +
          '" ' +
          (index === progress ? 'aria-current="step"' : "") +
          "><span>" +
          (index < progress
            ? icon("check")
            : icon(index === 0 ? "receipt" : index === 1 ? "clock" : "check")) +
          "</span><div><strong>" +
          (status === "New" ? "Received" : status) +
          "</strong><small>" +
          (index === progress
            ? "Current sample status"
            : index < progress
              ? "Completed step"
              : "Next step") +
          "</small></div></li>",
      )
      .join("") +
    '</ol><a class="ui-button ui-button-primary" href="?counter" target="_blank" rel="noopener">Open counter ' +
    '</a><button type="button" class="ui-button ui-button-quiet" id="again">Start another order</button></section></div></div>'
  );
}
export function workspace(state, prefs, orders, audio) {
  const all = ["All", "New", "Preparing", "Complete"];
  const visible = orders.filter(
    (o) => state.status === "All" || o.status === state.status,
  );
  const view = state.view;
  const sidebar =
    '<aside class="workspace-sidebar"><div class="workspace-brand"><span class="small-monogram">O&O</span><div><strong>Olive & Oak</strong><small>Sample workspace</small></div></div><nav class="workspace-nav" aria-label="Counter sections"><a href="?counter" data-view="orders" ' +
    (view === "orders" ? 'aria-current="page"' : "") +
    ">" +
    icon("receipt") +
    "Orders <b>" +
    orders.filter((o) => o.status === "New").length +
    '</b></a><a href="?counter&view=menu" data-view="menu" ' +
    (view === "menu" ? 'aria-current="page"' : "") +
    ">" +
    icon("settings") +
    'Menu & branding</a></nav><a class="workspace-guest-link" href="demo.html?table=08" target="_blank" rel="noopener">' +
    'Open guest menu</a><p class="workspace-scope">Sample orders sync between tabs in this browser.</p></aside>';
  const heading =
    '<div class="workspace-heading"><div><p class="ui-eyebrow">OLIVE & OAK / DEMONSTRATION</p><h1>' +
    (view === "orders" ? "Counter workspace" : "Menu & branding") +
    "</h1><p>" +
    (view === "orders"
      ? "A clear view of every sample order."
      : "Shape the menu your guests see.") +
    '</p></div><button type="button" class="ui-button sound-toggle ' +
    (audio ? "enabled" : "") +
    '" id="sound" aria-pressed="' +
    Boolean(audio) +
    '">' +
    icon("bell") +
    "Sound " +
    (audio ? "on" : "off") +
    "</button></div>";
  const board =
    '<div class="workspace-summary">' +
    ["New", "Preparing", "Complete"]
      .map(
        (s) =>
          "<div><span>" +
          icon(
            s === "New" ? "receipt" : s === "Preparing" ? "clock" : "check",
          ) +
          s +
          "</span><b>" +
          orders.filter((o) => o.status === s).length +
          "</b></div>",
      )
      .join("") +
    '</div><section class="orders-board" aria-labelledby="inbox-title"><div class="board-heading"><h2 id="inbox-title">Order inbox</h2><span>' +
    orders.length +
    " sample order" +
    (orders.length === 1 ? "" : "s") +
    "</span></div>" +
    segmented(
      all.map((s) => ({
        value: s,
        label: s === "All" ? "All orders" : s,
        count:
          s === "All"
            ? orders.length
            : orders.filter((o) => o.status === s).length,
        active: state.status === s,
        attribute: "data-status",
      })),
      "Order status",
    ) +
    '<div class="counter-inbox">' +
    (visible.length
      ? visible
          .map(
            (o) =>
              '<section class="counter-order" data-state="' +
              e(o.status) +
              '"><div class="order-meta"><span>#' +
              e(o.id.slice(-6).toUpperCase()) +
              '</span><time datetime="' +
              new Date(o.time).toISOString() +
              '">' +
              new Intl.DateTimeFormat("en", {
                hour: "2-digit",
                minute: "2-digit",
              }).format(o.time) +
              "</time></div>" +
              ticket(o) +
              '<div class="customer">' +
              Object.values(o.delivery || {})
                .map(e)
                .join(" · ") +
              "</div>" +
              (o.status !== "Complete"
                ? '<button type="button" class="ui-button ui-button-primary order-action" data-next="' +
                  o.id +
                  '" data-expected="' +
                  o.status +
                  '">' +
                  (o.status === "New" ? "Start preparing" : "Complete order") +
                  icon(o.status === "New" ? "clock" : "check") +
                  "</button>"
                : '<div class="completed-label">' +
                  icon("check") +
                  "Sample order complete</div>") +
              "</section>",
          )
          .join("")
      : emptyState(
          state.status === "All"
            ? "Ready for the first order"
            : "No " + state.status.toLowerCase() + " orders",
          "Open the guest menu in another tab and place a sample order.",
          '<a class="ui-button ui-button-primary" href="demo.html?table=08" target="_blank" rel="noopener">Open guest menu ' +
            "</a>",
          "receipt",
        )) +
    "</div></section>";
  const settings =
    '<div class="settings-layout"><section class="settings-card"><div class="panel-heading"><div><p class="ui-eyebrow">GUEST MENU</p><h2>Dish availability</h2></div></div><p class="settings-intro">Changes update the sample menu in other tabs of this browser.</p><div class="availability-list">' +
    dishes
      .map(
        (d) =>
          '<label class="availability-item">' +
          dishPicture(d.id) +
          "<span><strong>" +
          d.name +
          "</strong><small>" +
          money(d.price) +
          '</small></span><span class="availability-toggle"><input type="checkbox" data-available="' +
          d.id +
          '" ' +
          (prefs.hidden.includes(d.id) ? "" : "checked") +
          ' aria-label="' +
          d.name +
          ' available"><span class="switch-track"></span></span></label>',
      )
      .join("") +
    '</div></section><section class="settings-card"><p class="ui-eyebrow">RESTAURANT IDENTITY</p><h2>Brand colour</h2><label class="ui-select-label" for="theme">Menu colour</label><div class="ui-select-wrap"><select id="theme" class="ui-select">' +
    Object.keys(themes)
      .map(
        (t) =>
          "<option " +
          (t === prefs.theme ? "selected" : "") +
          ">" +
          t +
          "</option>",
      )
      .join("") +
    "</select>" +
    icon("chevron") +
    '</div><div class="brand-preview" style="--brand:' +
    themes[prefs.theme] +
    '"><span class="restaurant-monogram">O<span>&</span>O</span><strong>Olive & Oak</strong><small>Sample guest menu</small></div><a class="ui-button ui-button-quiet" href="demo.html" target="_blank" rel="noopener">Preview guest menu ' +
    "</a></section></div>";
  return (
    '<div class="workspace-layout">' +
    sidebar +
    '<div class="workspace-main">' +
    heading +
    (view === "orders" ? board : settings) +
    "</div></div>"
  );
}
