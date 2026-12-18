/* global publish, PUB_SUB_EVENTS -- optional Dawn-family theme pub/sub, checked with typeof before use */
(function () {
  if (window.wishlistExperienceLoaded) return;
  window.wishlistExperienceLoaded = true;
  const API = "/apps/wishlist";
  let lists = [], items = [], selected = "", shared = false;
  let hidePrices = false;
  let cartAllowed = true, loginRequired = false;
  let recommendationsEnabled = false, suggestionPromise = null;
  let guestCaptureEnabled = false;
  let guestEmailRecoveryEnabled = false;
  let guestRecoveryToken = new URLSearchParams(location.hash.slice(1)).get("wg_recover") || "";
  if (guestRecoveryToken) history.replaceState(null, "", location.pathname + location.search);
  let brandedShareOrigin = "";
  const selectedCompare = new Set();
  let dialog, content, feedback, extras, countBadge, launcherCount, feedbackTimer;
  let creatingList = false, loadedOnce = false;
  const element = (tag, text, attrs = {}) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, String(value));
    return node;
  };
  // Static, app-owned SVG markup only; shopper or product data never goes through innerHTML.
  const ICONS = {
    heart: '<path d="M12 20.3s-7.4-4.5-9.2-9.2C1.5 7.6 3.7 4 7.3 4c2 0 3.6 1.1 4.7 2.7C13.1 5.1 14.7 4 16.7 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.7-9.2 9.2-9.2 9.2z"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  };
  const icon = name => {
    const node = element("span", null, { class: "wg-icon", "aria-hidden": "true" });
    node.innerHTML = `<svg viewBox="0 0 24 24" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;
    return node;
  };
  const withIcon = (node, name) => { node.prepend(icon(name)); return node; };
  // Saved snapshots hold Liquid image_url output (protocol-relative CDN URL); ask the CDN for a small thumbnail.
  function thumbnail(src) {
    if (typeof src !== "string" || !src.trim()) return "";
    try {
      const value = src.trim();
      const url = new URL(value.startsWith("//") ? "https:" + value : /^https?:/i.test(value) ? value : location.origin + "/cdn/shop/" + value.replace(/^\/+/, ""));
      if (!/^https?:$/.test(url.protocol)) return "";
      url.searchParams.set("width", "300");
      return url.href;
    } catch { return ""; }
  }
  const money = cents => window.wishlistMarket?.format(cents) || "";
  const validColor = value => typeof value === "string" && value.length < 64 && window.CSS?.supports?.("color", value) ? value : "";
  function savedCount() {
    try { const saved = JSON.parse(localStorage.getItem("shopify_wishlist") || "[]"); return Array.isArray(saved) ? saved.length : 0; } catch { return 0; }
  }
  function updateCounts(total = savedCount()) {
    for (const node of [countBadge, launcherCount]) if (node) { node.textContent = total > 99 ? "99+" : String(total); node.hidden = total < 1; }
  }
  // Store links keep the shopper's language/market prefix (e.g. /fr/).
  const storeRoot = () => {
    const value = window.Shopify?.routes?.root || "/";
    const normalized = value.endsWith("/") ? value : value + "/";
    return /^\/(?:[A-Za-z0-9-]+\/)*$/.test(normalized) ? normalized : "/";
  };
  const session = () => {
    let value = localStorage.getItem("wishlist_session_id");
    if (!value) { value = "guest_" + crypto.randomUUID(); localStorage.setItem("wishlist_session_id", value); }
    return value;
  };
  async function request(path, body) {
    const response = await fetch(API + path, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sessionId: session(), ...body }) } : undefined);
    const json = await response.json().catch(() => ({ error: "Unable to update wishlist. Refresh and try again." }));
    if (!response.ok || json.error) throw new Error(json.error || "Unable to update wishlist. Please try again.");
    return json;
  }
  // Short-lived toast inside the panel; errors stay a little longer so they can be read.
  const notify = text => {
    if (!feedback) return;
    clearTimeout(feedbackTimer);
    feedback.textContent = text;
    if (text) feedbackTimer = setTimeout(() => { feedback.textContent = ""; }, /unable|failed|error|not|could/i.test(text) ? 7000 : 3200);
  };
  const button = (text, action) => {
    const node = element("button", text, { type: "button" });
    node.addEventListener("click", async () => {
      node.disabled = true;
      try { await action(); } catch (error) { notify(error.message); }
      finally { node.disabled = node.dataset.locked === "true"; }
    });
    return node;
  };
  const changed = () => {
    // Existing renderer and header own their caches; ask them to reconcile server state.
    window.dispatchEvent(new CustomEvent("wishlist:changed"));
    document.dispatchEvent(new CustomEvent("wishlist:changed"));
    document.dispatchEvent(new CustomEvent("wishlist:updated"));
  };
  async function load() {
    const token = new URL(location.href).searchParams.get("list_token");
    const [data] = await Promise.all([request(token ? `/lists?token=${encodeURIComponent(token)}` : `/lists?sessionId=${encodeURIComponent(session())}`), cartAllowed ? loadCart() : null]);
    shared = Boolean(data.shared);
    if (shared) { lists = [{ ...data.shared, id: "shared" }]; selected = "shared"; items = data.shared.entries.map((entry, i) => ({ ...entry.item, id: String(i), registryEntryId: entry.id, desired: entry.desired, purchased: entry.purchased || 0 })); }
    else { lists = data.lists; items = data.items; if (selected && !lists.some(list => list.id === selected)) selected = ""; }
    if (window.wishlistMarket && !hidePrices) items = await window.wishlistMarket.hydrate(items);
    suggestionPromise = null;
    loadedOnce = true;
    if (!shared) updateCounts(items.length);
    render();
  }
  async function mutate(body) { await request("/lists", body); await load(); }
  // Same removal as the wishlist page; elsewhere update the caches the header counter reads.
  async function removeSaved(item) {
    if (typeof window.removeFromWishlist === "function" && document.getElementById("wishlist-grid-container")) await window.removeFromWishlist(String(item.variantId));
    else {
      const result = await request("/wishlist", { status: "remove", variantId: String(item.variantId) });
      if (Array.isArray(result.items)) {
        localStorage.setItem("shopify_wishlist", JSON.stringify(result.items.map(row => String(row.variantId))));
        localStorage.setItem("shopify_wishlist_handles", JSON.stringify(result.items.map(row => row.variantItem?.product_handle).filter(Boolean)));
        localStorage.setItem("shopify_wishlist_data", JSON.stringify(result.items));
      }
      changed();
    }
    selectedCompare.delete(item.id);
    await load();
  }
  function shareLinks(list) {
    const box = element("div", null, { class: "wg-experience-actions" });
    const url = brandedShareOrigin ? new URL(`/shared/${list.shareToken}`, brandedShareOrigin) : new URL((window.wishlistMarket?.root() || "/") + "pages/wishlist", location.origin);
    if (!brandedShareOrigin) url.searchParams.set("list_token", list.shareToken);
    if (list.creator?.linkToken) url.searchParams.set("wg_campaign", list.creator.linkToken);
    box.classList.add("wg-share");
    box.append(button("Copy link", async () => { await navigator.clipboard.writeText(url.href); notify("Link copied."); }));
    if (navigator.share) box.append(button("Share", async () => { try { await navigator.share({ title: list.name, url: url.href }); } catch (error) { if (error.name !== "AbortError") throw error; } }));
    for (const [label, href] of [["WhatsApp", `https://wa.me/?text=${encodeURIComponent(list.name + " " + url.href)}`], ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url.href)}`], ["Email", `mailto:?subject=${encodeURIComponent(list.name)}&body=${encodeURIComponent(url.href)}`], ["SMS", `sms:?body=${encodeURIComponent(url.href)}`]]) box.append(element("a", label, { href, target: "_blank", rel: "noopener noreferrer" }));
    return box;
  }
  function comparison(rows) {
    const wrapper = element("div", null, { class: "wg-experience-comparison" });
    const table = element("table");
    for (const [label, fn] of [["Product", item => item.variantItem.product_title], ["Variant", item => item.variantItem.variant_title], ...(!hidePrices ? [["Price", item => item.marketPrice || "Price unavailable"]] : []), ["Availability", item => item.variantItem.available ? "In stock" : "Sold out"]]) {
      const tr = element("tr"); tr.append(element("th", label, { scope: "row" })); rows.forEach(item => tr.append(element("td", fn(item)))); table.append(tr);
    }
    wrapper.append(table); return wrapper;
  }
  // Header cart icon and cart drawer: fresh section HTML comes back with the add request
  // (Dawn-family ids); other themes get the count from /cart.js and the usual cart events.
  const THEME_CART_SECTIONS = ["cart-icon-bubble", "cart-drawer"];
  const sectionInner = (html, selector) => {
    if (typeof html !== "string") return null;
    const doc = new DOMParser().parseFromString(html, "text/html");
    return (selector ? doc.querySelector(selector) : null) || doc.querySelector(".shopify-section");
  };
  // Cart lines per variant, so each card can show "Add to cart" or "Remove from cart".
  let cartLines = new Map();
  function rememberCart(cart) {
    if (!Array.isArray(cart?.items)) return;
    cartLines = new Map();
    for (const line of cart.items) { const key = String(line.variant_id); cartLines.set(key, [...(cartLines.get(key) || []), line.key]); }
  }
  async function loadCart() {
    try { const response = await fetch(storeRoot() + "cart.js", { headers: { Accept: "application/json" } }); if (response.ok) rememberCart(await response.json()); } catch { /* Without cart data every card offers "Add to cart". */ }
  }
  async function refreshThemeCart(sections = {}) {
    const bubble = document.getElementById("cart-icon-bubble");
    const bubbleHtml = sectionInner(sections?.["cart-icon-bubble"]);
    if (bubble && bubbleHtml) bubble.innerHTML = bubbleHtml.innerHTML;
    const drawer = document.getElementById("CartDrawer");
    const drawerHtml = sectionInner(sections?.["cart-drawer"], "#CartDrawer");
    if (drawer && drawerHtml?.id === "CartDrawer") drawer.innerHTML = drawerHtml.innerHTML;
    let cart = null;
    try { const response = await fetch(storeRoot() + "cart.js", { headers: { Accept: "application/json" } }); if (response.ok) cart = await response.json(); } catch { /* Count refresh is best effort; the item is already in the cart. */ }
    rememberCart(cart);
    if (cart && Number.isFinite(cart.item_count)) {
      document.querySelector("cart-drawer")?.classList.toggle("is-empty", cart.item_count === 0);
      if (!bubbleHtml) document.querySelectorAll(".cart-count-bubble span[aria-hidden=true], .cart-count, [data-cart-count], .header__cart-count, .site-header__cart-count, .cart-link__bubble-num").forEach(node => { node.textContent = String(cart.item_count); });
    }
    for (const name of ["cart:refresh", "cart:updated", "cart:change"]) document.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: { cart } }));
    try { if (typeof publish === "function" && typeof PUB_SUB_EVENTS === "object") publish(PUB_SUB_EVENTS.cartUpdate, { source: "wishlist-growth", cartData: cart }); } catch { /* Theme pub/sub is optional. */ }
    return cart;
  }
  const LIST_KINDS = [["favorites", "Favorites"], ["wedding", "Wedding registry"], ["bridal", "Bridal registry"], ["birthday", "Birthday registry"], ["baby", "Baby shower registry"], ["gift", "Gift ideas"]];
  const kindLabel = kind => (LIST_KINDS.find(([value]) => value === kind) || [null, "List"])[1];
  function chip(label, count, active, onClick) {
    const node = element("button", null, { type: "button", class: "wg-chip", "aria-pressed": active ? "true" : "false" });
    node.append(element("span", label, { class: "wg-chip__label" }));
    if (count != null) node.append(element("span", String(count), { class: "wg-chip__count" }));
    node.addEventListener("click", onClick);
    return node;
  }
  function listTabs() {
    const nav = element("div", null, { class: "wg-tabs", role: "group", "aria-label": "Choose wishlist" });
    const pick = id => () => { selected = id; selectedCompare.clear(); render(); content.closest(".wg-drawer__body")?.scrollTo({ top: 0, behavior: "smooth" }); };
    nav.append(chip("All saved", items.length, selected === "", pick("")));
    lists.forEach(row => nav.append(chip(row.name, row.entries.length, selected === row.id, pick(row.id))));
    const add = withIcon(element("button", "New list", { type: "button", class: "wg-chip wg-chip--add", "aria-expanded": creatingList ? "true" : "false" }), "plus");
    add.addEventListener("click", () => { creatingList = !creatingList; render(); if (creatingList) content.querySelector(".wg-create input")?.focus(); });
    nav.append(add);
    return nav;
  }
  function createForm() {
    const form = element("form", null, { class: "wg-create" });
    const name = element("input", null, { placeholder: "e.g. Summer wedding", "aria-label": "New list name", maxlength: 80, required: true });
    const kind = element("select", null, { "aria-label": "List type" });
    for (const [value, label] of LIST_KINDS) kind.append(element("option", label, { value }));
    const submit = element("button", "Create list", { type: "submit", class: "wg-btn wg-btn--primary" });
    const cancel = element("button", "Cancel", { type: "button", class: "wg-btn wg-btn--ghost" });
    cancel.addEventListener("click", () => { creatingList = false; render(); });
    const row = element("div", null, { class: "wg-create__row" }); row.append(submit, cancel);
    form.append(element("p", "Create a new list", { class: "wg-create__title" }), name, kind, row);
    form.addEventListener("submit", async event => {
      event.preventDefault(); submit.disabled = true;
      try { await mutate({ action: "create", name: name.value, kind: kind.value }); creatingList = false; render(); notify(`“${name.value.trim()}” created.`); }
      catch (error) { notify(error.message); } finally { submit.disabled = false; }
    });
    return form;
  }
  function listSettings(list) {
    const box = element("details", null, { class: "wg-settings" });
    box.append(withIcon(element("summary", "List settings"), "settings"));
    const inner = element("div", null, { class: "wg-settings__inner" });
    const rename = element("form", null, { class: "wg-inline-form" });
    const name = element("input", null, { value: list.name, "aria-label": "Rename list", maxlength: 80, required: true });
    const save = element("button", "Rename", { type: "submit", class: "wg-btn wg-btn--soft" }); rename.append(name, save);
    rename.addEventListener("submit", async e => { e.preventDefault(); save.disabled = true; try { await mutate({ action: "rename", listId: list.id, name: name.value }); notify("List renamed."); } catch (error) { notify(error.message); } finally { save.disabled = false; } });
    inner.append(rename);
    const privacy = button(list.visibility === "public" ? "Make private" : "Make public", () => mutate({ action: list.visibility === "public" ? "private" : "publish", listId: list.id }));
    privacy.className = "wg-btn wg-btn--soft";
    inner.append(privacy);
    if (list.visibility === "public") {
      inner.append(element("p", "Share this list", { class: "wg-settings__label" }), shareLinks(list));
      const rotate = button("Replace share link", () => mutate({ action: "rotate", listId: list.id })); rotate.className = "wg-btn wg-btn--ghost"; inner.append(rotate);
    }
    const remove = button("Delete list", async () => { if (window.confirm(`Delete “${list.name}”? Saved products will remain in your wishlist.`)) { await mutate({ action: "delete", listId: list.id }); notify("List deleted."); } });
    remove.className = "wg-btn wg-btn--danger"; inner.append(remove);
    box.append(inner);
    return box;
  }
  function emptyState(list) {
    const box = element("div", null, { class: "wg-empty" });
    const art = element("div", null, { class: "wg-empty__art" }); art.append(icon("heart"));
    box.append(art);
    if (list && items.length) {
      box.append(element("h3", "This list is empty"), element("p", "Open “All saved”, then use “More options” on a product to add it here."));
      const back = element("button", "View all saved", { type: "button", class: "wg-btn wg-btn--primary" });
      back.addEventListener("click", () => { selected = ""; render(); }); box.append(back);
    } else {
      box.append(element("h3", "Your wishlist is empty"), element("p", "Tap the heart on any product to save it here for later."));
      box.append(element("a", "Start shopping", { href: storeRoot() + "collections/all", class: "wg-btn wg-btn--primary" }));
    }
    return box;
  }
  function priceBlock(item) {
    if (hidePrices) return null;
    const box = element("p", null, { class: "wg-card__price" });
    const now = item.marketPrice && item.marketPrice !== "Price unavailable" ? item.marketPrice : money(item.variantItem?.price);
    if (!now) return null;
    const compareAt = Number(item.compare_at_price), price = Number(item.price ?? item.variantItem?.price);
    const onSale = Number.isFinite(compareAt) && Number.isFinite(price) && compareAt > price;
    box.append(element("span", now, { class: onSale ? "wg-card__now is-sale" : "wg-card__now" }));
    if (onSale) box.append(element("s", money(compareAt), { class: "wg-card__was" }));
    return box;
  }
  function productCard(item, list, index) {
    const card = element("article", null, { class: "wg-card", style: `--i:${Math.min(index, 8)}` });
    const data = item.variantItem || {};
    const url = `${window.wishlistMarket?.root() || "/"}products/${encodeURIComponent(data.product_handle || "")}?variant=${encodeURIComponent(item.variantId)}`;
    const title = data.product_title || "View product";
    const media = element("a", null, { href: url, class: "wg-card__media", tabindex: "-1", "aria-hidden": "true" });
    const src = thumbnail(data.product_image);
    if (src) { const img = element("img", null, { src, alt: "", loading: "lazy", decoding: "async", width: 300, height: 400 }); img.addEventListener("error", () => { img.remove(); media.append(icon("heart")); }); media.append(img); }
    else media.append(icon("heart"));
    if (data.available === false) media.append(element("span", "Sold out", { class: "wg-card__flag" }));
    const info = element("div", null, { class: "wg-card__info" });
    info.append(element("a", title, { href: url, class: "wg-card__title" }));
    if (data.variant_title && data.variant_title !== "Default Title") info.append(element("p", data.variant_title, { class: "wg-card__variant" }));
    const price = priceBlock(item); if (price) info.append(price);
    const status = element("div", null, { class: "wg-card__status" });
    const cartFlag = element("span", "In your cart", { class: "wg-in-cart" }); cartFlag.hidden = true;
    status.append(element("span", data.available === false ? "Out of stock" : "In stock", { class: data.available === false ? "wg-stock is-out" : "wg-stock" }), cartFlag);
    info.append(status);
    const entry = list && !shared ? list.entries.find(row => row.itemId === item.id) : null;
    if (shared && list.kind !== "favorites") info.append(element("p", `Requested: ${item.desired}. Purchased through this list: ${item.purchased || 0}.`, { class: "wg-card__meta" }));
    else if (entry && list.kind !== "favorites") info.append(element("p", `Purchased through this list: ${entry.purchased || 0} of ${entry.desired} requested.`, { class: "wg-card__meta" }));
    card.append(media, info);

    const actions = element("div", null, { class: "wg-card__actions" });
    const giftEntry = list?.kind !== "favorites" ? (shared ? item.registryEntryId : entry?.id) : null;
    const filled = Boolean(shared && list.kind !== "favorites" && item.purchased >= item.desired);
    if (cartAllowed) {
      const variantKey = String(item.variantId);
      const paint = busy => {
        const inCart = cartLines.has(variantKey);
        cartButton.replaceChildren();
        cartButton.classList.toggle("is-in-cart", inCart);
        cartButton.append(busy ? (inCart ? "Removing…" : "Adding…") : inCart ? "Remove from cart" : filled ? "Requested quantity reached" : data.available === false ? "Sold out" : "Add to cart");
        if (!busy && !inCart && data.available !== false && !filled) withIcon(cartButton, "bag");
        cartButton.dataset.locked = String(!inCart && (data.available === false || filled));
        cartButton.disabled = busy || cartButton.dataset.locked === "true";
        cartButton.setAttribute("aria-label", inCart ? `Remove ${title} from cart` : `Add ${title} to cart`);
        cartFlag.hidden = !inCart;
      };
      const cartButton = button("Add to cart", async () => {
        const removing = cartLines.has(variantKey);
        paint(true);
        try {
          if (removing) {
            // Remove every cart line of this variant (one line per distinct set of properties).
            let result = {};
            for (const key of cartLines.get(variantKey)) {
              const response = await fetch((window.wishlistMarket?.root() || "/") + "cart/change.js", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ id: key, quantity: 0, sections: THEME_CART_SECTIONS, sections_url: location.pathname }) });
              if (!response.ok) throw new Error("Unable to remove this item from cart.");
              result = await response.json().catch(() => ({}));
            }
            await refreshThemeCart(result.sections);
            notify("Removed from cart.");
            return;
          }
          await addToCart();
        } catch (error) { await loadCart(); throw error; } finally { paint(false); }
      });
      const addToCart = async () => {
        const properties = { ...(!shared ? { _eventType: "PURCHASE", _wishlistId: item.wishlistId } : {}), ...(giftEntry ? { _wgRegistryEntry: giftEntry } : {}) };
        const campaignToken = !shared && await window.wishlistCampaignToken?.(item.wishlistId);
        if (campaignToken) properties._wgCampaignTouch = campaignToken;
        if (shared && list?.creator) {
          const proof = await window.wishlistCampaignCapture?.(list.creator.linkToken);
          if (proof) Object.assign(properties, { _eventType: "PURCHASE", _wishlistId: proof.wishlistId, _wgCampaignTouch: proof.token });
        }
        const response = await fetch((window.wishlistMarket?.root() || "/") + "cart/add.js", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ items: [{ id: item.variantId, quantity: 1, properties }], sections: THEME_CART_SECTIONS, sections_url: location.pathname }) });
        if (!response.ok) throw new Error("Unable to add this item to cart.");
        const added = await response.json().catch(() => ({}));
        const cart = await refreshThemeCart(added.sections);
        if (!cart) cartLines.set(variantKey, [...(cartLines.get(variantKey) || []), ...(added.items || []).map(line => line.key).filter(Boolean)]);
        notify("Added to cart.");
      };
      cartButton.className = "wg-btn wg-btn--primary wg-card__cart";
      paint(false);
      actions.append(cartButton);
    } else actions.append(element("a", loginRequired ? "Log in to add to cart" : "View product", { href: loginRequired ? storeRoot() + "account/login" : url, class: "wg-btn wg-btn--primary wg-card__cart" }));
    if (!shared) {
      if (list) {
        const out = button("Remove from list", () => mutate({ action: "remove", listId: list.id, itemId: item.id }));
        out.addEventListener("click", () => card.classList.add("is-removing"));
        out.className = "wg-icon-btn"; out.setAttribute("aria-label", `Remove ${title} from ${list.name}`); out.title = "Remove from list"; withIcon(out, "trash");
        actions.append(out);
      } else {
        const remove = button("Remove", () => removeSaved(item));
        remove.addEventListener("click", () => card.classList.add("is-removing"));
        remove.setAttribute("aria-label", `Remove ${title} from wishlist`);
        remove.className = "wg-icon-btn"; remove.title = "Remove"; withIcon(remove, "trash");
        actions.append(remove);
      }
    }
    card.append(actions);

    if (!shared) {
      const more = element("details", null, { class: "wg-more" });
      more.append(withIcon(element("summary", "More options"), "chevron"));
      const inner = element("div", null, { class: "wg-more__inner" });
      const label = element("label", null, { class: "wg-check" });
      const check = element("input", null, { type: "checkbox", "aria-label": `Compare ${data.product_title || "product"}` }); check.checked = selectedCompare.has(item.id);
      check.addEventListener("change", () => { if (check.checked && selectedCompare.size >= 4) { check.checked = false; notify("Compare up to four products."); return; } if (check.checked) selectedCompare.add(item.id); else selectedCompare.delete(item.id); render(); });
      label.append(check, element("span", "Compare"));
      inner.append(label);
      if (list && entry) {
        const row = element("div", null, { class: "wg-inline-form" });
        const quantity = element("input", null, { type: "number", min: 1, max: 100, value: entry.desired, "aria-label": "Desired quantity" });
        const save = button("Save quantity", () => mutate({ action: "add", listId: list.id, itemId: item.id, desired: Number(quantity.value) })); save.className = "wg-btn wg-btn--soft";
        row.append(element("span", "Wanted", { class: "wg-inline-form__label" }), quantity, save); inner.append(row);
      } else if (!list && lists.length) {
        const row = element("div", null, { class: "wg-inline-form" });
        const destination = element("select", null, { "aria-label": `List for ${data.product_title || "product"}` }); lists.forEach(option => destination.append(element("option", option.name, { value: option.id })));
        const add = button("Add to list", async () => { await mutate({ action: "add", listId: destination.value, itemId: item.id }); notify("Added to list."); }); add.className = "wg-btn wg-btn--soft";
        row.append(destination, add); inner.append(row);
      } else if (!list) inner.append(element("p", "Create a list with “New list” to organise products.", { class: "wg-card__meta" }));
      more.append(inner);
      if (selectedCompare.has(item.id)) more.open = true;
      card.append(more);
    }
    return card;
  }
  function render() {
    content.replaceChildren();
    const list = lists.find(row => row.id === selected);
    if (shared && list?.creator) content.append(element("p", `Curated by ${list.creator.name}. This creator may earn a commission from eligible purchases.`, { class: "wg-creator-disclosure" }));
    if (shared && list) {
      const head = element("div", null, { class: "wg-list-head" });
      head.append(element("h3", list.name), element("span", kindLabel(list.kind), { class: "wg-pill" }));
      content.append(head);
    }
    if (!shared) {
      content.append(listTabs());
      if (creatingList) content.append(createForm());
      if (list) {
        const head = element("div", null, { class: "wg-list-head" });
        head.append(element("h3", list.name), element("span", kindLabel(list.kind), { class: "wg-pill" }), element("span", list.visibility === "public" ? "Public" : "Private", { class: list.visibility === "public" ? "wg-pill is-public" : "wg-pill" }));
        content.append(head, listSettings(list));
      }
    }
    const rows = shared ? items : list ? items.filter(item => list.entries.some(entry => entry.itemId === item.id)) : items;
    if (!rows.length) content.append(emptyState(list));
    else {
      const grid = element("div", null, { class: "wg-cards" });
      rows.forEach((item, index) => grid.append(productCard(item, list, index)));
      content.append(grid);
    }
    const compare = rows.filter(item => selectedCompare.has(item.id));
    if (compare.length > 1) { content.append(element("h3", `Comparing ${compare.length} products`, { class: "wg-section-title" }), comparison(compare)); }
    else if (compare.length === 1) content.append(element("p", "Pick one more product to compare.", { class: "wg-hint" }));
    if (!shared) {
      renderRecent();
      if (recommendationsEnabled) {
        const region = element("section", null, { class: "wg-experience-recommendations", "aria-label": "Recommended products" });
        content.append(region); renderSuggestions(region);
      }
    }
  }
  function skeleton() {
    const box = element("div", null, { class: "wg-cards", "aria-hidden": "true" });
    for (let i = 0; i < 3; i++) {
      const card = element("div", null, { class: "wg-card wg-card--skeleton" });
      const info = element("div", null, { class: "wg-card__info" });
      info.append(element("span", null, { class: "wg-bone" }), element("span", null, { class: "wg-bone wg-bone--short" }), element("span", null, { class: "wg-bone wg-bone--tiny" }));
      card.append(element("div", null, { class: "wg-card__media wg-bone" }), info);
      box.append(card);
    }
    return box;
  }
  async function renderSuggestions(region) {
    try {
      const root = window.Shopify?.routes?.root || "/";
      suggestionPromise ||= (async () => {
        const result = await request(`/recommendations?sessionId=${encodeURIComponent(session())}`);
        const groups = [];
        const together = await Promise.all((result.recommendations || []).map(async row => {
          const response = await fetch(`${root}products/${encodeURIComponent(row.handle)}.js`);
          if (!response.ok) return null;
          const product = await response.json();
          return product.available ? { handle: product.handle, title: product.title } : null;
        }));
        if (together.some(Boolean)) groups.push({ title: "Inspired by saved products", products: together.filter(Boolean) });
        if (result.sourceProductId) for (const intent of ["related", "complementary"]) {
          const response = await fetch(`${root}recommendations/products.json?product_id=${encodeURIComponent(result.sourceProductId)}&limit=4&intent=${intent}`);
          if (!response.ok) continue;
          const json = await response.json();
          const savedIds = new Set(items.map(item => item.productId));
          const products = (json.products || []).filter(product => product.available && !savedIds.has(String(product.id)));
          if (products.length) groups.push({ title: intent === "complementary" ? "Complete the look" : "You may also like", products });
        }
        return groups;
      })();
      const groups = await suggestionPromise;
      if (!region.isConnected) return;
      const seen = new Set();
      for (const group of groups) {
        const products = group.products.filter(product => !seen.has(product.handle));
        if (!products.length) continue;
        region.append(element("h3", group.title, { class: "wg-section-title" }));
        const links = element("div", null, { class: "wg-experience-actions wg-rail" });
        for (const product of products) { seen.add(product.handle); links.append(element("a", product.title, { href: `${root}products/${encodeURIComponent(product.handle)}` })); }
        region.append(links);
      }
    } catch { /* Suggestions are optional; saving and list management remain usable. */ }
  }
  function renderRecent() {
    let recent = []; try { recent = JSON.parse(localStorage.getItem("wishlist_recently_viewed") || "[]"); } catch { /* Ignore corrupt optional browser data. */ }
    if (!Array.isArray(recent) || !recent.length) return;
    content.append(element("h3", "Recently viewed", { class: "wg-section-title" }));
    const links = element("div", null, { class: "wg-experience-actions wg-rail" });
    recent.filter(row => typeof row.handle === "string").slice(0, 12).forEach(row => links.append(element("a", row.title || row.handle, { href: `${storeRoot()}products/${encodeURIComponent(row.handle)}` }))); content.append(links);
  }
  const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  async function open() {
    if (!dialog.open) {
      dialog.classList.remove("is-closing");
      dialog.showModal();
      document.documentElement.classList.add("wg-drawer-open");
    }
    if (!loadedOnce) content.replaceChildren(skeleton());
    try { await load(); } catch (error) { if (!loadedOnce) content.replaceChildren(); notify(error.message); }
  }
  // Slide the panel out before closing; Escape and the native close path skip straight to cleanup.
  function closePanel() {
    if (!dialog.open || dialog.classList.contains("is-closing")) return;
    if (reducedMotion()) { dialog.close(); return; }
    dialog.classList.add("is-closing");
    setTimeout(() => { if (dialog.classList.contains("is-closing")) dialog.close(); }, 260);
  }
  function showGuestCapture() {
    if (!guestCaptureEnabled || window.wishlist_experience_customer?.id || document.querySelector("#wg-guest-dialog[open]")) return;
    let capture = document.getElementById("wg-guest-dialog");
    if (!capture) {
      capture = element("dialog", null, { id: "wg-guest-dialog", class: "wg-experience", "aria-labelledby": "wg-guest-title" });
      capture.append(element("h2", "Keep your wishlist", { id: "wg-guest-title" }));
      const close = element("button", "Continue shopping", { type: "button" }); close.addEventListener("click", () => capture.close()); capture.append(close);
      capture.append(element("p", "Sign in through Shopify to keep your saved products across devices."));
      const form = document.getElementById("wg-guest-capture-form");
      if (form) { form.hidden = false; capture.append(form); }
      if (guestEmailRecoveryEnabled) {
        const recovery = element("form", null, { class: "wg-experience-actions" });
        const email = element("input", null, { type: "email", required: true, maxlength: 254, autocomplete: "email", "aria-label": "Email for guest wishlist confirmation" });
        const submit = element("button", "Email me a confirmation link", { type: "submit" }), status = element("p", "", { role: "status", "aria-live": "polite" });
        recovery.append(element("p", "Already subscribed? Confirm your email to recover this guest list and receive reminders without signing in. This does not subscribe a new email or grant access to an existing customer account."), email, submit, status);
        recovery.addEventListener("submit", async event => { event.preventDefault(); submit.disabled = true; try { const result = await request("/guest-recovery", { intent: "request", email: email.value }); status.textContent = result.message; } catch (error) { status.textContent = error.message; } finally { submit.disabled = false; } });
        capture.append(recovery);
      }
      const login = new URL("/customer_authentication/login", location.origin);
      login.searchParams.set("return_to", (window.Shopify?.routes?.root || "/") + "pages/wishlist");
      capture.append(element("a", "Sign in to save across devices", { href: login.href }));
      document.body.append(capture);
    }
    // Avoid stacked modal dialogs; the shopper can reopen wishlist management later.
    if (dialog?.open) dialog.close();
    capture.showModal();
  }
  async function boot() {
    let recovered = false, recoveryError = "";
    if (guestRecoveryToken) {
      try { const result = await request("/guest-recovery", { intent: "confirm", token: guestRecoveryToken }); localStorage.setItem("wishlist_session_id", result.sessionId); recovered = true; }
      catch (error) { recoveryError = error.message; }
      guestRecoveryToken = "";
    }
    const config = await request("/customization");
    try { guestEmailRecoveryEnabled = (await request("/guest-recovery")).enabled === true; } catch { /* Guest recovery is optional. */ }
    request("/branding").then(value => { try { const url = new URL(value.shareOrigin); if (url.protocol === "https:" && !url.username && !url.password) brandedShareOrigin = url.origin; } catch { /* Keep normal store sharing. */ } }).catch(() => {});
    recommendationsEnabled = Boolean(config.recommendationsEnabled);
    guestCaptureEnabled = Boolean(config.guestCaptureEnabled);
    const customer = window.wishlist_experience_customer || {};
    // Same rule as wishlist.js: guest price hiding is a wholesale-only option.
    hidePrices = Boolean(config.storeType === "wholesale" && config.hidePriceGuest && !customer.id);
    if (config.storeType === "wholesale") {
      loginRequired = !customer.id;
      let tags = []; try { tags = JSON.parse(config.allowCustomer || "[]"); } catch { /* Missing allowed tags deny cart access. */ }
      cartAllowed = Boolean(customer.id && Array.isArray(tags) && (customer.tags || []).some(tag => tags.some(allowed => String(allowed).toLowerCase() === String(tag).toLowerCase())));
    }
    if (config.customCss) { const style = element("style"); style.textContent = config.customCss; document.head.append(style); }
    document.documentElement.classList.toggle("wg-sticky-mobile", Boolean(config.stickyMobile));
    dialog = element("dialog", null, { class: "wg-experience wg-drawer", "aria-labelledby": "wg-experience-title" });
    // Merchant Appearance colours (validated as CSS colours) brand the panel and launcher.
    const accent = validColor(config.wishlistPageBtnBgColor) || validColor(config.pdpBtnBgColor);
    const accentText = validColor(config.wishlistPageBtnTextColor) || validColor(config.pdpBtnTextColor);
    const brand = document.documentElement.style;
    if (accent) brand.setProperty("--wg-accent", accent);
    if (accentText) brand.setProperty("--wg-accent-text", accentText);
    const header = element("header", null, { class: "wg-drawer__header" });
    const heading = element("div", null, { class: "wg-drawer__heading" });
    const badge = element("span", null, { class: "wg-drawer__mark" }); badge.append(icon("heart"));
    const titleWrap = element("div");
    const title = element("h2", "My Wishlist", { id: "wg-experience-title" });
    countBadge = element("span", "0", { class: "wg-count", "aria-label": "Saved products" }); countBadge.hidden = true; title.append(countBadge);
    titleWrap.append(title, element("p", "Saved for later", { class: "wg-drawer__sub" }));
    heading.append(badge, titleWrap);
    const close = element("button", null, { type: "button", class: "wg-drawer__close", "aria-label": "Close wishlist" }); close.append(icon("close"));
    close.addEventListener("click", closePanel);
    header.append(heading, close);
    feedback = element("p", "", { role: "status", "aria-live": "polite", class: "wg-toast" });
    const body = element("div", null, { class: "wg-drawer__body" });
    content = element("div", null, { class: "wg-drawer__content" }); extras = element("div", null, { class: "wg-drawer__extras" });
    body.append(content, extras);
    const footer = element("footer", null, { class: "wg-drawer__footer" });
    const fullPage = element("a", "View full wishlist", { href: storeRoot() + "pages/wishlist", class: "wg-btn wg-btn--outline" });
    // Same as the header heart: make sure the wishlist page exists before going there.
    fullPage.addEventListener("click", async event => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try { await fetch(`${API}/handle/wishlist/page?handle=wishlist`, { method: "POST" }); } catch { /* The page usually exists already. */ }
      location.assign(fullPage.href);
    });
    footer.append(fullPage);
    const keep = element("button", "Continue shopping", { type: "button", class: "wg-btn wg-btn--primary" }); keep.addEventListener("click", closePanel); footer.append(keep);
    dialog.append(header, feedback, body, footer); document.body.append(dialog);
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closePanel();
    });
    dialog.addEventListener("close", () => { dialog.classList.remove("is-closing"); document.documentElement.classList.remove("wg-drawer-open"); });
    for (const target of [window, document]) for (const name of ["wishlist:changed", "wishlist:updated"]) target.addEventListener(name, () => updateCounts());
    window.addEventListener("storage", event => { if (event.key === "shopify_wishlist") updateCounts(); });
    if (recoveryError) notify(recoveryError);
    if (customer.id) request("/ad-consent").then(preferences => {
      if (!preferences.providers?.length && !preferences.granted) return;
      const allowed = () => { try { return window.Shopify?.customerPrivacy?.marketingAllowed?.() === true && window.Shopify?.customerPrivacy?.saleOfDataAllowed?.() === true; } catch { return false; } };
      const region = element("section"); region.append(element("h3", "Personalized advertising"), element("p", `If you choose to allow it, this store can share a hashed email identifier and wishlist audience membership with ${preferences.providers.join(", ")} for personalized ads. Permission expires after 90 days. This is separate from email and browser reminders. You can withdraw here.`));
      const consent = element("input", null, { type: "checkbox", "aria-label": "Allow wishlist advertising data use and personalized ads for the listed providers" });
      const label = element("label", "Allow advertising data use and personalized ads "); label.prepend(consent); region.append(label, button("Save advertising permission", async () => {
        if (!consent.checked || !allowed()) throw new Error("Select advertising permission and allow marketing/data sharing in the store privacy settings first.");
        await request("/ad-consent", { intent: "grant", providers: preferences.providers, marketingAllowed: true, saleOfDataAllowed: true }); notify("Advertising permission saved for the listed providers. You can withdraw at any time.");
      }), button("Withdraw advertising permission", async () => { await request("/ad-consent", { intent: "withdraw" }); consent.checked = false; notify("Permission withdrawn. Removal requests will be sent to connected providers; processing may take time."); }));
      extras.append(region);
      document.addEventListener("visitorConsentCollected", () => { if (!allowed()) { consent.checked = false; request("/ad-consent", { intent: "withdraw" }).catch(() => { /* Explicit withdrawal can retry if this browser is offline. */ }); } });
    }).catch(() => { /* Optional advertising controls must not block wishlist use. */ });
    if (customer.id && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window) {
      // Fetch configuration without prompting. Permission is requested only by the
      // shopper's click after the store's marketing privacy permission is checked.
      request("/push").then(push => {
        const marketingAllowed = () => { try { return window.Shopify?.customerPrivacy?.marketingAllowed?.() === true; } catch { return false; } };
        if (push.enabled) extras.append(button("Enable browser reminders", async () => {
          if (!marketingAllowed()) throw new Error("Allow marketing in the store's privacy settings before enabling browser reminders.");
          if (await Notification.requestPermission() !== "granted") throw new Error("Browser notifications were not allowed. You can change this in your browser settings.");
          const registration = await navigator.serviceWorker.register(`${API}/push-worker`, { scope: `${API}/` });
          if (!registration.active) await new Promise((resolve, reject) => {
            const worker = registration.installing || registration.waiting;
            if (!worker) { reject(new Error("Browser reminder setup is unavailable.")); return; }
            const timer = setTimeout(() => reject(new Error("Browser reminder setup timed out. Please try again.")), 15000);
            const changed = () => { if (worker.state === "activated") { clearTimeout(timer); worker.removeEventListener("statechange", changed); resolve(); } else if (worker.state === "redundant") { clearTimeout(timer); worker.removeEventListener("statechange", changed); reject(new Error("Browser reminder setup failed.")); } };
            worker.addEventListener("statechange", changed); changed();
          });
          const key = Uint8Array.from(atob(push.publicKey.replace(/-/g, "+").replace(/_/g, "/") + "="), char => char.charCodeAt(0));
          let subscription = await registration.pushManager.getSubscription();
          const fresh = !subscription;
          subscription ||= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
          try {
            if (!marketingAllowed()) throw new Error("Marketing permission changed; browser reminders were not enabled.");
            await request("/push", { intent: "subscribe", consent: true, subscription: subscription.toJSON() });
          } catch (error) { if (fresh) await subscription.unsubscribe(); throw error; }
          notify("Browser reminders enabled for 90 days. Disable reminders here to remove all your registered browsers.");
        }));
        extras.append(button("Disable browser reminders on all devices", async () => {
          await request("/push", { intent: "remove" });
          const registration = await navigator.serviceWorker.getRegistration(`${API}/`);
          await (await registration?.pushManager.getSubscription())?.unsubscribe();
          notify("Browser reminders disabled on all your registered devices.");
        }));
        document.addEventListener("visitorConsentCollected", async () => {
          if (marketingAllowed()) return;
          try { await request("/push", { intent: "remove" }); const registration = await navigator.serviceWorker.getRegistration(`${API}/`); await (await registration?.pushManager.getSubscription())?.unsubscribe(); } catch { /* Next explicit disable can retry; never subscribe on withdrawal. */ }
        });
      }).catch(() => { /* Optional push service must not block ordinary wishlist use. */ });
    }
    if (guestCaptureEnabled && !customer.id) {
      const keepGuest = button("Keep wishlist across devices", showGuestCapture); keepGuest.className = "wg-btn wg-btn--soft wg-guest-cta"; extras.prepend(keepGuest);
      document.addEventListener("wishlist:saved", () => {
        try { if (sessionStorage.getItem("wg-guest-prompted")) return; sessionStorage.setItem("wg-guest-prompted", "1"); } catch { return; }
        showGuestCapture();
      });
      if (document.querySelector("#wg-guest-capture-form [role=alert], #wg-guest-capture-form [role=status]")) showGuestCapture();
    }
    if (config.floatingLauncher) {
      const launcher = element("button", null, { type: "button", class: "wg-experience-launcher", "aria-label": "Open wishlist" });
      launcher.append(icon("heart"), element("span", "Wishlist", { class: "wg-launcher__label" }));
      launcherCount = element("span", "0", { class: "wg-launcher__count", "aria-hidden": "true" }); launcher.append(launcherCount);
      launcher.addEventListener("click", () => { if (config.wishlistDrawer) open().catch(error => notify(error.message)); else location.assign(storeRoot() + "pages/wishlist"); });
      document.body.append(launcher);
      updateCounts();
    }
    // "Open as a side panel" covers every wishlist entry in the header (our heart icon or a theme
    // link to the wishlist page), with or without the floating button. Capture phase, so the heart
    // icon's own page-navigation handler does not run. New-tab clicks and the wishlist page keep links.
    if (config.wishlistDrawer) document.addEventListener("click", event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || document.getElementById("wishlist-grid-container")) return;
      let url; try { url = new URL(link.href, location.href); } catch { return; }
      if (url.origin !== location.origin || !/\/pages\/wishlist\/?$/.test(url.pathname) || url.searchParams.has("list_token")) return;
      if (!link.matches(".header__icon--wishlist") && !link.closest("header, .header, .site-header, .shopify-section-header, [id*=header], [class*=header]")) return;
      event.preventDefault(); event.stopPropagation();
      open().catch(error => notify(error.message));
    }, true);
    // Off unless the merchant turns on "Lists, gift registries & compare" (Wishlist features).
    if (config.listToolsEnabled === true && document.querySelector("#wishlist-grid-container")) {
      const manage = button("Manage lists, gifts & compare", open); manage.className = "wg-experience-manage"; document.querySelector("#wishlist-grid-container").before(manage);
    }
    if (new URL(location.href).searchParams.has("list_token")) await open();
    else if (recovered) { await open(); changed(); notify("Your guest list was recovered. Reminder delivery still follows your email preferences."); }
    if (location.pathname.startsWith(storeRoot() + "cart")) await cartSaveButtons();
    const match = location.pathname.match(/\/products\/([^/]+)/);
    if (match) {
      const response = await fetch(`${storeRoot()}products/${encodeURIComponent(decodeURIComponent(match[1]))}.js`);
      if (response.ok) {
        const product = await response.json();
        let recent = []; try { recent = JSON.parse(localStorage.getItem("wishlist_recently_viewed") || "[]"); } catch { /* Optional cache. */ }
        if (!Array.isArray(recent)) recent = [];
        localStorage.setItem("wishlist_recently_viewed", JSON.stringify([{ handle: product.handle, title: product.title }, ...recent.filter(row => row.handle !== product.handle)].slice(0, 12)));
        const viewKey = `wishlist_view_${product.id}`;
        // Search engines and automated browsers render pages too; they are not shoppers.
        const automated = navigator.webdriver || /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|prerender/i.test(navigator.userAgent || "");
        if (!automated && !sessionStorage.getItem(viewKey) && product.variants?.length) {
          const variant = product.variants.find(row => String(row.id) === new URL(location.href).searchParams.get("variant")) || product.variants[0];
          await request("/activity", { productId: String(product.id), variantId: String(variant.id) }); sessionStorage.setItem(viewKey, "1");
        }
      }
    }
  }
  async function cartSaveButtons() {
    const response = await fetch("/cart.js"); if (!response.ok) return;
    const cart = await response.json();
    const region = element("section", null, { class: "wg-experience-cart" }); region.append(element("h2", "Save for later"));
    for (const item of cart.items) region.append(button(`Save ${item.product_title} for later`, async () => {
      await request("/wishlist", { status: "added", productId: String(item.product_id), variantId: String(item.variant_id) });
      const removal = await fetch("/cart/change.js", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.key, quantity: 0 }) });
      if (!removal.ok) throw new Error("Saved to wishlist. Cart removal failed; the item remains in your cart.");
      changed(); location.reload();
    }));
    const main = document.querySelector("main") || document.body; main.append(region);
  }
  const start = () => boot().catch(error => { if (feedback) notify(error.message); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
