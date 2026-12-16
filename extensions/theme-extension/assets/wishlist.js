(function () {
  const WISHLIST_KEY = "shopify_wishlist";
  const SESSION_KEY = "wishlist_session_id";
  const APP_URL = "/apps/wishlist";
  const SHOP =
    window.wishlist_shop_domain ||
    (window.Shopify && window.Shopify.shop) ||
    "";
  const CUSTOMER_ID = window.wishlist_customer_id || null;
  // Store links keep the shopper's language/market prefix (e.g. /fr/), like markets.js.
  const storeRoot = () => {
    const value = window.Shopify?.routes?.root || window.wishlist_root_url || "/";
    const normalized = value.endsWith("/") ? value : value + "/";
    return /^\/(?:[A-Za-z0-9-]+\/)*$/.test(normalized) ? normalized : "/";
  };

  const LAST_CUSTOMER_KEY = "wishlist_last_customer_id";

  const getSessionId = () => {
    let sid = localStorage.getItem(SESSION_KEY);
    if (!sid) {
      sid = "guest_" + crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, sid);
    }
    return sid;
  };

  const checkCustomerSession = () => {
    const lastCustomerId = localStorage.getItem(LAST_CUSTOMER_KEY);
    const currentCustId = CUSTOMER_ID ? CUSTOMER_ID.toString() : "";

    // Case A: Customer Logged Out
    if (lastCustomerId && !currentCustId) {
      console.log("[Wishlist] Customer Logout Detected! Clearing session & storage.");
      localStorage.removeItem(WISHLIST_KEY);
      localStorage.removeItem(WISHLIST_KEY + "_handles");
      localStorage.removeItem("shopify_wishlist_data");
      localStorage.removeItem(LAST_CUSTOMER_KEY);
      localStorage.removeItem(SESSION_KEY);
      return getSessionId();
    }
    // Case B: Customer Switched
    else if (currentCustId && lastCustomerId && lastCustomerId !== currentCustId) {
      console.log("[Wishlist] Customer Switch Detected! Clearing previous cached items.");
      localStorage.removeItem(WISHLIST_KEY);
      localStorage.removeItem(WISHLIST_KEY + "_handles");
      localStorage.removeItem("shopify_wishlist_data");
      localStorage.setItem(LAST_CUSTOMER_KEY, currentCustId);
    }
    // Case C: Customer Logged In
    else if (currentCustId) {
      localStorage.setItem(LAST_CUSTOMER_KEY, currentCustId);
    }
    return getSessionId();
  };

  let currentCartIds = [];
  let currentWishlistId = null;
  const pendingRemovals = new Set();
  let customConfig = {
    wishlistPageTitle: "My Wishlist",
    wishlistPageTitleAlignment: "center",
    wishlistPageBtnLabel: "Add to Cart",
    wishlistPageAddedBtnLabel: "Added to Cart",
    wishlistPageBtnBgColor: "#000000",
    wishlistPageAddedBtnBgColor: "#4CAF50",
    wishlistPageBtnTextColor: "#ffffff",
    wishlistPageRemoveIconColor: "#ff4d4d",
    emptyWishlistText: "Your wishlist is empty.",
    emptyWishlistTextColor: "#555555",
    shopNowBtnText: "Shop Now",
    shopNowBtnUrl: "/collections/all",
    shopNowBtnBgColor: "#000000",
    shopNowBtnTextColor: "#ffffff",
  };

  function applyCustomizationProperties(data) {
    if (!data) return;
    const root = document.documentElement;
    // Remove (X) button on photos follows the card-heart look; the app embed sets the same attribute.
    if (["circle", "shadow", "none"].includes(data.cardIconBackground))
      root.setAttribute("data-wg-card-bg", data.cardIconBackground);
    if (data.wishlistPageBtnBgColor)
      root.style.setProperty(
        "--wishlist-page-btn-bg",
        data.wishlistPageBtnBgColor,
      );
    if (data.wishlistPageBtnTextColor)
      root.style.setProperty(
        "--wishlist-page-btn-text",
        data.wishlistPageBtnTextColor,
      );
    if (data.wishlistPageAddedBtnBgColor)
      root.style.setProperty(
        "--wishlist-page-added-bg",
        data.wishlistPageAddedBtnBgColor,
      );
    if (data.wishlistPageRemoveIconColor)
      root.style.setProperty(
        "--wishlist-page-remove-color",
        data.wishlistPageRemoveIconColor,
      );
    if (data.shareBtnBgColor)
      root.style.setProperty("--wishlist-share-bg", data.shareBtnBgColor);
    if (data.shareBtnIconColor)
      root.style.setProperty("--wishlist-share-icon", data.shareBtnIconColor);

    const pos = data.shareBtnPosition || "bottom-right";
    const offsetX =
      (data.shareBtnOffsetX !== undefined ? data.shareBtnOffsetX : 30) + "px";
    const offsetY =
      (data.shareBtnOffsetY !== undefined ? data.shareBtnOffsetY : 30) + "px";

    if (pos.includes("top")) {
      root.style.setProperty("--wishlist-share-top", offsetY);
      root.style.setProperty("--wishlist-share-bottom", "auto");
    } else {
      root.style.setProperty("--wishlist-share-bottom", offsetY);
      root.style.setProperty("--wishlist-share-top", "auto");
    }

    if (pos.includes("left")) {
      root.style.setProperty("--wishlist-share-left", offsetX);
      root.style.setProperty("--wishlist-share-right", "auto");
    } else {
      root.style.setProperty("--wishlist-share-right", offsetX);
      root.style.setProperty("--wishlist-share-left", "auto");
    }
    root.style.setProperty(
      "--wishlist-page-font",
      data.wishlistPageFont || "inherit",
    );
    root.style.setProperty("--grid-mobile", data.productCardGridMobile || 2);
    root.style.setProperty("--grid-tablet", data.productCardGridTablet || 3);
    root.style.setProperty("--grid-desktop", data.productCardGridDesktop || 4);
    root.style.setProperty("--grid-gap", (data.productCardGridGap || 5) + "px");
  }

  // Instant hydration of customConfig from localStorage
  try {
    const cachedCfg = localStorage.getItem("wishlist_custom_config");
    if (cachedCfg) {
      customConfig = Object.assign({}, customConfig, JSON.parse(cachedCfg));
      applyCustomizationProperties(customConfig);
    }
  } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }

  function getTranslation(key, customVal) {
    if (window.wishlist_is_primary_locale) {
      return customVal;
    }
    const translations = window.wishlist_translations || {};
    const trans = translations[key];
    if (trans && !trans.includes("translation missing")) {
      return trans;
    }
    return customVal;
  }

  function updateHeaderCartCount(count) {
    const itemCount = parseInt(count);
    if (isNaN(itemCount)) return;

    // Expand selectors to catch all standard, custom, and Web Component theme cart badge elements
    const countSelectors = [
      ".cart-count",
      "[data-cart-count]",
      ".cart-count-bubble span:not(.visually-hidden)",
      ".cart-count-bubble",
      ".header__cart-count",
      ".site-header__cart-count",
      ".cart-link__bubble",
      ".cart-bubble",
      ".cart-badge",
      ".cart-icon-bubble span:not(.visually-hidden)",
      'a[href*="/cart"] span',
      'a[href*="/cart"] [class*="count"]',
      'a[href*="/cart"] [class*="bubble"]',
      'a[href*="/cart"] [class*="badge"]',
      'button[aria-controls*="cart"] span',
      'button[aria-controls*="Cart"] span',
      ".header__icon--cart span",
      ".site-header__cart span",
    ];

    document.querySelectorAll(countSelectors.join(", ")).forEach((el) => {
      if (
        el.classList.contains("visually-hidden") ||
        el.classList.contains("sr-only")
      ) {
        el.textContent = `${itemCount} item${itemCount === 1 ? "" : "s"}`;
        return;
      }
      el.textContent = itemCount;
    });

    // Update or toggle visibility of count bubbles and parent badge wrappers
    const bubbleSelectors = [
      ".cart-count-bubble",
      ".cart-count-badge",
      ".cart-bubble",
      ".cart-badge",
      ".cart-link__bubble",
      "[data-cart-count-bubble]",
    ];
    document.querySelectorAll(bubbleSelectors.join(", ")).forEach((bubble) => {
      if (itemCount === 0) {
        bubble.style.display = "none";
        bubble.classList.add("is-empty", "hidden", "hide");
      } else {
        bubble.style.display = "";
        bubble.classList.remove("is-empty", "hidden", "hide");
      }
    });

    // Toggle parent badge containers inside cart icons if present
    document
      .querySelectorAll(
        'a[href*="/cart"], button[aria-controls*="cart"], button[aria-controls*="Cart"], .header__icon--cart',
      )
      .forEach((parent) => {
        const badge = parent.querySelector(
          '.cart-count-bubble, .cart-bubble, .cart-badge, [class*="bubble"], [class*="badge"], [class*="count"]',
        );
        if (badge) {
          if (itemCount === 0) {
            badge.style.display = "none";
            badge.classList.add("is-empty", "hidden", "hide");
          } else {
            badge.style.display = "";
            badge.classList.remove("is-empty", "hidden", "hide");
          }
        }
      });
  }

  // Intercept Cart AJAX requests to keep wishlist buttons in sync with theme cart drawer
  let isSyncing = false;
  async function syncCartState() {
    if (isSyncing) return;
    isSyncing = true;
    try {
      // Use standard fetch instead of originalFetch to avoid Illegal Invocation errors
      const cartRes = await fetch("/cart.js");
      const cartData = await cartRes.json();
      currentCartIds = cartData.items.map((item) => item.variant_id.toString());

      if (cartData.item_count !== undefined) {
        updateHeaderCartCount(cartData.item_count);
      }

      document.querySelectorAll(".wishlist__item").forEach((itemEl) => {
        const variantId = itemEl.getAttribute("data-variant-id");
        const btn = itemEl.querySelector(".wishlist__add-to-cart");
        if (
          btn &&
          !btn.disabled &&
          btn.getAttribute("onclick") &&
          btn.getAttribute("onclick").includes("toggleCart")
        ) {
          const isInCart = currentCartIds.includes(variantId);
          const btnAdded = getTranslation(
            "added_btn_label",
            customConfig.wishlistPageAddedBtnLabel,
          );
          const btnLabel = getTranslation(
            "btn_label",
            customConfig.wishlistPageBtnLabel,
          );

          btn.innerText = isInCart ? btnAdded : btnLabel;
          btn.style.background = isInCart
            ? customConfig.wishlistPageAddedBtnBgColor
            : customConfig.wishlistPageBtnBgColor;
          btn.setAttribute(
            "onclick",
            `toggleCart('${variantId}', this, ${isInCart})`,
          );
        }
      });
    } catch (e) {
      console.error("Wishlist Cart Sync Error", e);
    }
    setTimeout(() => (isSyncing = false), 500);
  }

  // Fallback: Mutation Observer & Global Click Listener for Cart Drawer actions
  function observeCartDOM() {
    const drawer = document.querySelector(
      "cart-drawer, #CartDrawer, .drawer, .cart-drawer, #cart-notification",
    );
    if (drawer && !window.wishlistCartObserved) {
      window.wishlistCartObserved = true;
      const observer = new MutationObserver((mutations) => {
        let shouldSync = false;
        for (const m of mutations) {
          if (
            (m.type === "childList" &&
              (m.removedNodes.length > 0 || m.addedNodes.length > 0)) ||
            m.type === "attributes"
          ) {
            shouldSync = true;
          }
        }
        if (shouldSync) setTimeout(syncCartState, 400);
      });
      observer.observe(drawer, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class", "open"],
      });
    }
  }
  document.addEventListener("DOMContentLoaded", observeCartDOM);
  setTimeout(observeCartDOM, 2000); // Check again after 2s in case it was injected late

  // Global click listener for drawer links (e.g. <a href="/cart/change?id=...&quantity=0">Remove</a>)
  document.addEventListener("click", function (e) {
    const target = e.target.closest(
      'a, button, [role="button"], .line-item__remove-link',
    );
    if (!target) return;

    const href = target.getAttribute("href") || "";
    const action = target.getAttribute("formaction") || "";
    const isCartAction =
      href.includes("/cart") ||
      action.includes("/cart") ||
      target.closest("cart-drawer, .cart-drawer, #CartDrawer, #cart-drawer");

    if (isCartAction) {
      setTimeout(syncCartState, 500);
      setTimeout(syncCartState, 1500);
    }
  });

  // Intercept Fetch
  if (!window.wishlistFetchIntercepted) {
    window.wishlistFetchIntercepted = true;
    const originalFetch = window.fetch;
    window.fetch = async function () {
      const response = await originalFetch.apply(this, arguments);
      const url =
        arguments[0] && typeof arguments[0] === "string"
          ? arguments[0]
          : arguments[0] && arguments[0].url
            ? arguments[0].url
            : "";
      if (
        url &&
        (url.includes("cart/add") ||
          url.includes("cart/change") ||
          url.includes("cart/update") ||
          url.includes("cart/clear"))
      ) {
        setTimeout(syncCartState, 500);
      }
      return response;
    };
  }

  // Intercept XMLHttpRequest
  if (!window.wishlistXHRIntercepted) {
    window.wishlistXHRIntercepted = true;
    const originalXHR = window.XMLHttpRequest;
    const newXHR = function () {
      const xhr = new originalXHR();
      xhr.addEventListener("load", function () {
        if (
          xhr._url &&
          (xhr._url.includes("cart/add") ||
            xhr._url.includes("cart/change") ||
            xhr._url.includes("cart/update") ||
            xhr._url.includes("cart/clear"))
        ) {
          setTimeout(syncCartState, 500);
        }
      });
      const originalOpen = xhr.open;
      xhr.open = function (method, url) {
        this._url = url;
        return originalOpen.apply(this, arguments);
      };
      return xhr;
    };
    window.XMLHttpRequest = newXHR;
  }
  function hasAllowedTag() {
    if (!customConfig.allowCustomer) return false;
    try {
      const allowedTags = JSON.parse(customConfig.allowCustomer);
      if (!Array.isArray(allowedTags) || allowedTags.length === 0) return false;
      const customerTags = window.wishlist_customer_tags || [];
      return customerTags.some((userTag) =>
        allowedTags.some(
          (allowedTag) => allowedTag.toLowerCase() === userTag.toLowerCase(),
        ),
      );
    } catch (e) {
      return false;
    }
  }

  async function fetchCustomization() {
    try {
      const res = await fetch(`${APP_URL}/customization`);
      const data = await res.json();
      if (data.id) {
        customConfig = data;
        try {
          localStorage.setItem("wishlist_custom_config", JSON.stringify(data));
        } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
        applyCustomizationProperties(data);
      }
    } catch (err) {
      console.error("Customization Fetch Error:", err);
    }
  }

  function getShareButtonHtml() {
    const iconStyle = customConfig.shareIconStyle || "nodes";

    if (iconStyle === "arrow_up") {
      const color = customConfig.fixedShareIconColor || "#000000";
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-share"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>`;
      return `<button id="wishlist-share-btn" aria-label="Share Wishlist" style="position: absolute; right: 0; top: 50%; transform: translateY(-50%); background: transparent; border: none; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: opacity 0.2s; padding: 10px;" onmouseover="this.style.opacity=0.6" onmouseout="this.style.opacity=1">${svg}</button>`;
    } else {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-share-2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
      return `<button class="wishlist__share-floating-btn" id="wishlist-share-btn" aria-label="Share Wishlist">${svg}</button>`;
    }
  }

  function bindShareButton() {
    const button = document.getElementById("wishlist-share-btn");
    if (button) button.addEventListener("click", window.handleShare);
    scheduleSharePosition();
  }

  let sharePositionPending = false;
  let shareOccupant = null;
  // The fixed-position element a covering node belongs to (another app's button, a drawer...).
  function fixedAncestor(node) {
    for (let el = node; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      if (getComputedStyle(el).position === "fixed") return el;
    }
    return null;
  }
  function isShown(el) {
    if (!el?.isConnected) return false;
    const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && Number(style.opacity) > 0;
  }
  function scheduleSharePosition() {
    if (sharePositionPending) return;
    sharePositionPending = true;
    requestAnimationFrame(() => {
      sharePositionPending = false;
      const button = document.getElementById("wishlist-share-btn");
      if (!button?.classList.contains("wishlist__share-floating-btn")) return;
      if (button.classList.contains("wishlist__share-in-header")) {
        // Back to the merchant's position once the control that took the spot is gone.
        if (!isShown(shareOccupant)) { shareOccupant = null; button.classList.remove("wishlist__share-in-header"); scheduleSharePosition(); }
        return;
      }
      if (document.querySelector("dialog[open]")) return;
      const rect = button.getBoundingClientRect();
      const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
      if (!hit || button.contains(hit)) return;
      // Other apps can occupy the same floating position (chat bubble, another app's
      // button). Keep sharing reachable in this page's header instead of fighting them.
      // A large layer (theme cart drawer, menu, pop-up, overlay) is temporary: the
      // button stays where the merchant put it.
      const occupant = fixedAncestor(hit);
      if (!occupant) return;
      const box = occupant.getBoundingClientRect();
      if (box.width > window.innerWidth * 0.4 || box.height > window.innerHeight * 0.4) return;
      shareOccupant = occupant;
      button.classList.add("wishlist__share-in-header");
    });
  }
  window.addEventListener("resize", scheduleSharePosition);
  new MutationObserver(scheduleSharePosition).observe(document.body, { childList: true, subtree: true });

  async function fetchWishlist(importShared = true) {
    // Show skeleton loaders instantly based on localStorage count
    const viewingShared = importShared ? sharedParam() : null;
    const container = document.getElementById("wishlist-grid-container");
    if (container && !viewingShared) {
      try {
        const localWishlistData = JSON.parse(
          localStorage.getItem("shopify_wishlist_data"),
        );
        const localWishlist =
          JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];

        // Strict cache validation: Ensure cached items possess full variant details
        const isValidCache =
          localWishlistData &&
          Array.isArray(localWishlistData) &&
          localWishlistData.length > 0 &&
          localWishlistData.length === localWishlist.length &&
          localWishlistData.every(
            (item) =>
              item &&
              item.variantItem &&
              item.variantItem.product_title &&
              item.variantItem.product_handle,
          );

        if (isValidCache) {
          // If we have complete cached data, render it immediately!
          renderWishlist(localWishlistData);
        } else if (localWishlist.length > 0) {
          const title = getTranslation(
            "page_title",
            customConfig.wishlistPageTitle || "My Wishlist",
          );

          container.innerHTML = `
              <header class="section-header" style="position: relative; text-align: ${customConfig.wishlistPageTitleAlignment || "center"}; margin-bottom: 30px;">
                  <h1 class="wishlist__title-page" style=" padding-right: 50px;">${escapeHtml(title)}</h1>
                  ${getShareButtonHtml()}
              </header>
              <div class="wishlist__grid" style="--wishlist-card-border-color: ${customConfig.productCardBorderColor || "#e8e8e8"}; --wishlist-card-border-style: ${customConfig.productCardBorderStyle || "solid"}; --wishlist-card-border-width: ${customConfig.productCardBorderWidth !== undefined ? customConfig.productCardBorderWidth : 1}px; --wishlist-card-border-radius: ${customConfig.productCardBorderRadius !== undefined ? customConfig.productCardBorderRadius : 8}px;">
                  ${Array(localWishlist.length)
                    .fill(
                      `
                  <div class="skel-card">
                      <div class="skel-img">&nbsp;</div>
                      <div class="skel-content">
                          <div class="skel-line" style="height: 18px; width: 80%;">&nbsp;</div>
                          <div class="skel-line" style="height: 14px; width: 50%;">&nbsp;</div>
                          <div class="skel-line" style="height: 20px; width: 40%;">&nbsp;</div>
                          <div class="skel-line" style="height: 44px; width: 100%; margin-top: 8px;">&nbsp;</div>
                      </div>
                  </div>
                  `,
                    )
                    .join("")}
              </div>
           `;
          bindShareButton();
        }
      } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
    }

    const sid = checkCustomerSession();
    let cartData = { items: [] };
    let data = { items: [] };

    try {
      // 1. Fetch Customization, Cart, and Wishlist concurrently!
      const [cartRes, res] = await Promise.all([
        fetch("/cart.js")
          .then((r) => r.json())
          .catch(() => ({ items: [] })),
        fetch(
          `${APP_URL}/wishlist?customerId=${CUSTOMER_ID || ""}&sessionId=${sid || ""}`,
        )
          .then(async (response) => {
            const result = await response.json();
            if (!response.ok || result.error || !Array.isArray(result.items)) throw new Error("Wishlist could not be loaded");
            return result;
          }),
        fetchCustomization(),
      ]);

      cartData = cartRes;
      data = res;

      currentCartIds = (cartData.items || []).map((item) =>
        item.variant_id.toString(),
      );
      if (cartData.currency) {
        window.wishlist_currency_iso = cartData.currency;
      }

      currentWishlistId = data.wishlistId;

      let items = data.items || [];

      // Shopify Ajax product values already use the active presentment currency.
      // Resolve the exact variant; never estimate its conversion from product minima.
      if (items.length && window.wishlistMarket) items = await window.wishlistMarket.hydrate(items);
      else items = items.map(item => ({ ...item, price: null, compare_at_price: null }));

      localStorage.setItem("shopify_wishlist_data", JSON.stringify(items));
      // The header counter and heart buttons read these caches. Keep them in step with the
      // server list (e.g. right after a shared wishlist was imported), not only after a reload.
      rememberOwnList(items);
      // A shared link shows the other person's products; the visitor chooses what to save.
      if (viewingShared && viewingShared !== currentWishlistId) {
        await showSharedWishlist(viewingShared, items);
        return;
      }
      renderWishlist(items);

      // Trigger 3rd party currency converters immediately
      setTimeout(triggerCurrencyApps, 500);

    } catch (err) {
      console.error("Wishlist Fetch Error:", err);
      const container = document.getElementById("wishlist-grid-container");
      if (container) {
        container.innerHTML =
          '<div class="wishlist__empty-message" role="alert">We couldn\'t load your wishlist. Your saved items have not been removed. <button type="button" onclick="window.location.reload()">Try again</button></div>';
      }
    }
  }

  // --- Shared wishlist view -------------------------------------------------
  // A link with ?shared_id=... shows the other person's products without changing
  // the visitor's own wishlist. The visitor picks products (all unsaved ones are
  // pre-selected) and saves them with one click, or saves one card at a time.
  let sharedView = null;
  const sharedParam = () => new URLSearchParams(window.location.search).get("shared_id");
  function ownWishlistUrl() {
    const url = new URL(window.location.href);
    url.searchParams.delete("shared_id");
    return url.pathname + url.search;
  }
  // Header counter and heart buttons read these caches (see the heart snippet).
  function rememberOwnList(items) {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(items.map((item) => String(item.variantId))));
    localStorage.setItem(WISHLIST_KEY + "_handles", JSON.stringify(items.map((item) => item.variantItem?.product_handle).filter(Boolean)));
    document.dispatchEvent(new CustomEvent("wishlist:updated"));
  }

  async function showSharedWishlist(sharedId, ownItems) {
    let items = null;
    try {
      const res = await fetch(`${APP_URL}/wishlist?sharedId=${encodeURIComponent(sharedId)}`);
      const data = await res.json();
      if (!res.ok || data.error || !Array.isArray(data.items)) throw new Error("Shared wishlist unavailable");
      items = data.items.filter((item) => /^\d+$/.test(String(item.variantId)) && /^\d+$/.test(String(item.productId)));
      if (items.length && window.wishlistMarket) items = await window.wishlistMarket.hydrate(items);
      else items = items.map((item) => ({ ...item, price: null, compare_at_price: null }));
    } catch (err) {
      console.error("Shared Wishlist Error:", err);
    }
    const saved = new Set(ownItems.map((item) => String(item.variantId)));
    sharedView = { id: sharedId, items: items || [], failed: items === null, saved, selected: new Set(), message: "", busy: false };
    sharedView.items.forEach((item) => { if (!saved.has(String(item.variantId))) sharedView.selected.add(String(item.variantId)); });
    renderSharedWishlist();
  }

  function sharedBarState() {
    const view = sharedView;
    const unsaved = view.items.filter((item) => !view.saved.has(String(item.variantId)));
    const count = view.selected.size;
    return { unsaved, count, all: unsaved.length > 0 && unsaved.every((item) => view.selected.has(String(item.variantId))) };
  }

  function renderSharedWishlist() {
    const container = document.getElementById("wishlist-grid-container");
    const view = sharedView;
    if (!container || !view) return;
    const align = customConfig.wishlistPageTitleAlignment || "center";
    const mine = ownWishlistUrl();
    if (!view.items.length) {
      container.innerHTML = `
        <div class="wishlist__shared-empty" style="text-align: ${align};">
          <p class="wishlist__shared-eyebrow">Shared with you</p>
          <h1 class="wishlist__title-page">Shared wishlist</h1>
          <p class="wishlist__shared-sub">${view.failed ? "This shared wishlist could not be loaded. Please check the link or try again." : "This shared wishlist is empty or no longer available."}</p>
          <a class="wishlist__shared-btn" href="${escapeHtml(mine)}">View my wishlist</a>
        </div>`;
      return;
    }
    const { unsaved, count, all } = sharedBarState();
    const total = view.items.length;
    container.innerHTML = `
      <header class="section-header wishlist__shared-head" style="text-align: ${align};">
        <p class="wishlist__shared-eyebrow">Shared with you</p>
        <h1 class="wishlist__title-page">Shared wishlist</h1>
        <p class="wishlist__shared-sub">${total} product${total === 1 ? "" : "s"} picked for you. Choose the ones you like and save them to your own wishlist.</p>
      </header>
      <div class="wishlist__shared-bar">
        ${unsaved.length ? `
        <label class="wishlist__shared-all"><input type="checkbox" data-shared-all ${all ? "checked" : ""}><span>Select all</span></label>
        <span class="wishlist__shared-count" data-shared-count>${count} of ${unsaved.length} selected</span>
        <div class="wishlist__shared-actions">
          <a class="wishlist__shared-mine" href="${escapeHtml(mine)}">My wishlist <span>${view.saved.size}</span></a>
          <button type="button" class="wishlist__shared-btn" data-shared-save ${count && !view.busy ? "" : "disabled"}>${view.busy ? "Saving…" : `Save selected (${count})`}</button>
        </div>` : `
        <span class="wishlist__shared-done"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>All of these are in your wishlist</span>
        <div class="wishlist__shared-actions">
          <a class="wishlist__shared-btn" href="${escapeHtml(mine)}">View my wishlist (${view.saved.size})</a>
        </div>`}
      </div>
      <p class="wishlist__shared-status${view.error ? " is-error" : ""}" role="status" aria-live="polite">${escapeHtml(view.message)}</p>
      <div class="wishlist__grid" style="--wishlist-card-border-color: ${customConfig.productCardBorderColor || "#e8e8e8"}; --wishlist-card-border-style: ${customConfig.productCardBorderStyle || "solid"}; --wishlist-card-border-width: ${customConfig.productCardBorderWidth !== undefined ? customConfig.productCardBorderWidth : 1}px; --wishlist-card-border-radius: ${customConfig.productCardBorderRadius !== undefined ? customConfig.productCardBorderRadius : 8}px;">
        ${view.items.map((item) => {
          const id = String(item.variantId);
          const isSaved = view.saved.has(id);
          const isPicked = view.selected.has(id);
          const { data, imgSrc, showSaleBadge, buttonHtml, priceHtml } = cardParts(item);
          const name = data.product_title || "product";
          const variant = data.title && data.title !== "Default Title" ? data.title : "";
          return `
          <div class="wishlist__item wishlist__item--shared${isSaved ? " is-saved" : ""}${isPicked ? " is-picked" : ""}" data-variant-id="${id}" style="cursor: pointer;" onclick="if(!event.target.closest('button') && !event.target.closest('a') && !event.target.closest('label')) window.location.href='${productUrl(data.product_handle, item.variantId)}'">
            <label class="wishlist__pick" title="${isSaved ? "Already in your wishlist" : "Select"}">
              <input type="checkbox" data-pick="${id}" ${isSaved || isPicked ? "checked" : ""} ${isSaved ? "disabled" : ""} aria-label="${escapeHtml(`Select ${name}`)}">
              <span aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg></span>
            </label>
            <div class="wishlist__image-wrapper">
              ${showSaleBadge ? '<span class="wishlist__sale-badge">ON SALE</span>' : ""}
              <img src="${escapeHtml(imgSrc)}" class="wishlist__image" alt="${escapeHtml(data.product_title)}" width="600" height="900" loading="lazy">
            </div>
            <div class="wishlist__content">
              <a href="${productUrl(data.product_handle, item.variantId)}" class="wishlist__title">${escapeHtml(data.product_title)}</a>
              <p class="wishlist__variant-title">${escapeHtml(variant)}</p>
              <div class="wishlist__price-wrapper" style="margin-bottom: 10px;">${priceHtml}</div>
              <button type="button" class="wishlist__shared-heart${isSaved ? " is-saved" : ""}" data-save-one="${id}" ${isSaved || view.busy ? "disabled" : ""} aria-label="${escapeHtml(isSaved ? `${name} is in your wishlist` : `Save ${name} to your wishlist`)}">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="${isSaved ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.3s-7.4-4.5-9.2-9.2C1.5 7.6 3.7 4 7.3 4c2 0 3.6 1.1 4.7 2.7C13.1 5.1 14.7 4 16.7 4c3.6 0 5.8 3.6 4.5 7.1-1.8 4.7-9.2 9.2-9.2 9.2z"/></svg>
                <span>${isSaved ? "Saved" : "Save"}</span>
              </button>
              ${buttonHtml}
            </div>
          </div>`;
        }).join("")}
      </div>`;
    container.onchange = (event) => {
      const pick = event.target.closest("[data-pick]");
      if (pick) {
        if (pick.checked) view.selected.add(pick.dataset.pick); else view.selected.delete(pick.dataset.pick);
        pick.closest(".wishlist__item")?.classList.toggle("is-picked", pick.checked);
      } else if (event.target.matches("[data-shared-all]")) {
        const on = event.target.checked;
        sharedBarState().unsaved.forEach((item) => { if (on) view.selected.add(String(item.variantId)); else view.selected.delete(String(item.variantId)); });
        container.querySelectorAll("[data-pick]:not(:disabled)").forEach((box) => { box.checked = on; box.closest(".wishlist__item")?.classList.toggle("is-picked", on); });
      } else return;
      const state = sharedBarState();
      const allBox = container.querySelector("[data-shared-all]");
      if (allBox) allBox.checked = state.all;
      container.querySelector("[data-shared-count]").textContent = `${state.count} of ${state.unsaved.length} selected`;
      const save = container.querySelector("[data-shared-save]");
      save.textContent = `Save selected (${state.count})`;
      save.disabled = !state.count;
    };
    container.onclick = (event) => {
      const one = event.target.closest("[data-save-one]");
      if (one) { event.stopPropagation(); saveSharedItems([one.dataset.saveOne]); return; }
      if (event.target.closest("[data-shared-save]")) saveSharedItems([...view.selected]);
    };
  }

  async function saveSharedItems(ids) {
    const view = sharedView;
    if (!view || view.busy) return;
    const picked = view.items.filter((item) => ids.includes(String(item.variantId)) && !view.saved.has(String(item.variantId)));
    if (!picked.length) return;
    view.busy = true; view.message = ""; view.error = false;
    renderSharedWishlist();
    let savedCount = 0;
    try {
      // The API accepts at most 100 variants per request; saved variants are deduplicated.
      for (let offset = 0; offset < picked.length; offset += 100) {
        const chunk = picked.slice(offset, offset + 100);
        const res = await fetch(`${APP_URL}/wishlist`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ customerId: CUSTOMER_ID, sessionId: getSessionId(), status: "bulk_add", items: chunk.map((item) => ({ productId: String(item.productId), variantId: String(item.variantId) })) }),
        });
        const result = await res.json().catch(() => ({}));
        if (!res.ok || result.error) throw new Error(res.status === 403 ? "Your wishlist is full, so these products could not be saved. Remove a product from your wishlist and try again." : "These products could not be saved. Please try again.");
        chunk.forEach((item) => { view.saved.add(String(item.variantId)); view.selected.delete(String(item.variantId)); });
        savedCount += chunk.length;
        if (Array.isArray(result.items)) { view.saved = new Set(result.items.map((row) => String(row.variantId))); rememberOwnList(result.items); }
      }
      view.message = `${savedCount} product${savedCount === 1 ? "" : "s"} saved to your wishlist.`;
      document.dispatchEvent(new CustomEvent("wishlist:saved"));
    } catch (err) {
      view.error = true;
      view.message = savedCount ? `${savedCount} saved. ${err.message}` : err.message;
    } finally {
      view.busy = false;
      // Refresh the caches from the server too, in case the response had no list.
      try {
        const res = await fetch(`${APP_URL}/wishlist?customerId=${CUSTOMER_ID || ""}&sessionId=${checkCustomerSession() || ""}`);
        const own = await res.json();
        if (res.ok && Array.isArray(own.items)) { view.saved = new Set(own.items.map((row) => String(row.variantId))); rememberOwnList(own.items); }
      } catch { /* The next page load syncs the header count. */ }
      renderSharedWishlist();
    }
  }

  window.handleShare = () => {
    if (!currentWishlistId) {
      alert("Please add some items to your wishlist first before sharing!");
      return;
    }

    const shareUrl = new URL(`${window.wishlistMarket?.root() || "/"}pages/wishlist`, window.location.origin);
    shareUrl.searchParams.set("shared_id", currentWishlistId);
    if (document.getElementById("wishlist-share-dialog")) return;
    const opener = document.activeElement;
    const dialog = document.createElement("dialog");
    dialog.id = "wishlist-share-dialog";
    dialog.className = "wishlist__share-dialog";
    dialog.setAttribute("aria-labelledby", "wishlist-share-heading");
    const shareIcon = (paths, extra = "") => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${paths}</svg>`;
    const channel = (key, label, icon) => `<a class="wishlist__share-channel" data-channel="${key}" target="_blank" rel="noopener noreferrer"><span class="wishlist__share-dot wishlist__share-dot--${key}">${icon}</span>${label}</a>`;
    dialog.innerHTML =
      '<div class="wishlist__share-head">' +
        '<span class="wishlist__share-badge">' + shareIcon('<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>') + '</span>' +
        '<div class="wishlist__share-head-text"><h2 id="wishlist-share-heading">Share your wishlist</h2><p class="wishlist__share-sub">Anyone with this link can view and save these products.</p></div>' +
        '<button type="button" class="wishlist__share-x" data-close aria-label="Close">' + shareIcon('<path d="M18 6 6 18M6 6l12 12"/>') + '</button>' +
      '</div>' +
      '<label class="wishlist__share-label" for="wishlist-share-link">Wishlist link</label>' +
      '<div class="wishlist__share-field"><input id="wishlist-share-link" type="url" readonly>' +
        '<button type="button" class="wishlist__share-copy" data-copy><span class="wl-share-idle">Copy link</span><span class="wl-share-done">' + shareIcon('<path d="M20 6 9 17l-5-5"/>', 'style="width:16px;height:16px;vertical-align:-3px"') + ' Copied</span></button></div>' +
      '<p class="wishlist__share-status" role="status" aria-live="polite"></p>' +
      '<div class="wishlist__share-divider">Or share on</div>' +
      '<div class="wishlist__share-channels">' +
        channel("whatsapp", "WhatsApp", shareIcon('<path d="M3 21l1.65-4.95A8.5 8.5 0 1 1 7.95 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z" fill="currentColor" stroke="none"/>')) +
        channel("facebook", "Facebook", '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4c-.3 0-1.2-.1-2.2-.1-2.2 0-3.8 1.3-3.8 3.9v2.3H8v3h2.5V21z"/></svg>') +
        channel("x", "X", '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7L22 21h-6.2l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.9 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z"/></svg>') +
        channel("email", "Email", shareIcon('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>')) +
        '<button type="button" class="wishlist__share-channel" data-native><span class="wishlist__share-dot wishlist__share-dot--more">' + shareIcon('<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>') + '</span>More</button>' +
      '</div>';
    const input = dialog.querySelector("input");
    input.value = shareUrl.href;
    const status = dialog.querySelector('[role="status"]');
    const shareText = "Check out my wishlist!";
    const link = encodeURIComponent(shareUrl.href);
    const channelUrls = {
      whatsapp: `https://wa.me/?text=${encodeURIComponent(`${shareText} ${shareUrl.href}`)}`,
      facebook: `https://www.facebook.com/sharer/sharer.php?u=${link}`,
      x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${link}`,
      email: `mailto:?subject=${encodeURIComponent(customConfig.wishlistPageTitle || "My Wishlist")}&body=${encodeURIComponent(`${shareText}\n\n${shareUrl.href}`)}`,
    };
    dialog.querySelectorAll("[data-channel]").forEach((anchor) => {
      anchor.href = channelUrls[anchor.dataset.channel];
      if (anchor.dataset.channel === "email") anchor.removeAttribute("target");
    });
    input.addEventListener("click", () => input.select());
    const copyButton = dialog.querySelector("[data-copy]");
    let copiedTimer;
    copyButton.addEventListener("click", async () => {
      try {
        if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
        await navigator.clipboard.writeText(shareUrl.href);
        status.textContent = "Wishlist link copied.";
        copyButton.classList.add("is-copied");
        clearTimeout(copiedTimer);
        copiedTimer = setTimeout(() => copyButton.classList.remove("is-copied"), 2000);
      } catch {
        input.focus(); input.select();
        status.textContent = "Copy the selected link to share your wishlist.";
      }
    });
    const native = dialog.querySelector("[data-native]");
    native.hidden = typeof navigator.share !== "function";
    native.addEventListener("click", async () => {
      try { await navigator.share({ title: customConfig.wishlistPageTitle || "My Wishlist", text: shareText, url: shareUrl.href }); }
      catch (error) { if (error.name !== "AbortError") status.textContent = "Device sharing is unavailable. Use Copy link or copy the link above."; }
    });
    // A click on the dimmed area outside the card closes it.
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) dialog.close();
    });
    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => { dialog.remove(); if (opener?.isConnected) opener.focus(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    copyButton.focus();
  };

  console.log("🔥 Wishlist JS Loaded - Version 3.0 (with price details)");

  document.addEventListener("DOMContentLoaded", () => {
    // Fix for Shopify Section API: dynamically injected CSS via innerHTML gets stuck on media="print"
    if (window.location.pathname.includes("/pages/")) {
      const fixPrintStyles = () => {
        document.querySelectorAll('link[media="print"]').forEach((link) => {
          if (
            link.href &&
            link.href.includes("cdn.shopify.com") &&
            (link.href.includes("component") ||
              link.href.includes("section") ||
              link.href.includes("cart"))
          ) {
            link.media = "all";
          }
        });
      };

      fixPrintStyles(); // Initial check

      const observer = new MutationObserver((mutations) => {
        let shouldFix = false;
        mutations.forEach((mutation) => {
          if (mutation.addedNodes.length > 0) shouldFix = true;
        });
        if (shouldFix) fixPrintStyles();
      });

      observer.observe(document.body, { childList: true, subtree: true });
    }

    bindShareButton();
  });

  // Also try to attach immediately if DOM is already loaded
  bindShareButton();

  function formatPrice(priceInCents) {
    if (priceInCents == null || !Number.isFinite(priceInCents)) return '<span class="money price-item">Price unavailable</span>';
    const isoCode = window.wishlist_currency_iso || "USD";
    const localeCode = window.wishlist_locale_iso || undefined;
    const formatted = new Intl.NumberFormat(localeCode, {
      style: "currency",
      currency: isoCode,
      currencyDisplay: "narrowSymbol",
    }).format(priceInCents / 100);

    // Include both money and price-item to cover all major currency apps.
    // Wrap the raw amount so apps can parse it easily.
    return `<span class="money price-item price-item--regular" data-currency="${isoCode}" data-currency-${isoCode}="${formatted}">${formatted}</span>`;
  }

  // Helper to trigger 3rd party currency apps on our dynamic content
  function triggerCurrencyApps() {
    if (
      typeof window.Currency !== "undefined" &&
      window.Currency.convertAll &&
      window.shopCurrency
    ) {
      try {
        let targetCurrency = window.Currency.currentCurrency;
        const picker = document.querySelector("[name=currencies]");
        if (picker) targetCurrency = picker.value;
        window.Currency.convertAll(window.shopCurrency, targetCurrency);
      } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
    }
    if (typeof window.doubly !== "undefined" && window.doubly.init) {
      try {
        window.doubly.init();
      } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
    }
    document.dispatchEvent(new CustomEvent("currency:update"));
    document.dispatchEvent(new CustomEvent("doubly:reload"));
  }

  // 3rd party currency apps often cache DOM elements on load.
  // When the user changes the dropdown, they don't know about our dynamically injected wishlist prices.
  // This mutation observer watches for changes on the body (like class="currency-sar") or currency pickers
  // to forcefully re-trigger conversion on our wishlist.
  document.addEventListener("click", (e) => {
    // If user clicks anything resembling a currency/country dropdown
    if (
      e.target.closest("select") ||
      e.target.closest(".disclosure") ||
      e.target.closest(".currency-picker") ||
      e.target.closest('form[action="/localization"]')
    ) {
      setTimeout(triggerCurrencyApps, 500);
      setTimeout(triggerCurrencyApps, 1500);
    }
  });

  function formatImageUrl(url) {
    if (!url)
      return "//cdn.shopify.com/s/files/1/0533/2089/files/placeholder-images-image_600x.png";
    if (url.startsWith("http")) return url;
    if (url.startsWith("//")) return "https:" + url;

    // Modern Shopify CDN format: https://shop-domain/cdn/shop/files/xyz.jpg
    const shop = SHOP || (window.Shopify && window.Shopify.shop);
    const cleanUrl = url.startsWith("/") ? url.slice(1) : url;

    return `https://${shop}/cdn/shop/${cleanUrl}`;
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  }

  function encodeHandle(value) {
    return encodeURIComponent(String(value || "")).replaceAll("'", "%27");
  }

  // Link to the exact variant the shopper saved, so the product page opens on it.
  function productUrl(handle, variantId) {
    const base = `${storeRoot()}products/${encodeHandle(handle)}`;
    return /^\d+$/.test(String(variantId || "")) ? `${base}?variant=${variantId}` : base;
  }

  // Card values shared by the shopper's own list and a shared wishlist view.
  function cardParts(item) {
    const data = item.variantItem || {};
    const imgSrc = formatImageUrl(data.product_image);
    const isInCart = currentCartIds.includes(
      item.variantId.toString(),
    );
    const isAvailable =
      item.available !== undefined
        ? item.available
        : data.available !== false;

    const compareAtPrice =
      item.compare_at_price !== undefined
        ? item.compare_at_price
        : data.compare_at_price;
    const price =
      item.price !== undefined ? item.price : data.price;
    const isDiscounted =
      compareAtPrice &&
      parseFloat(compareAtPrice) > parseFloat(price);

    let hasSaleTag = item.hasSaleTag;
    if (hasSaleTag === undefined) {
      const rawTags = data.tags || item.tags;
      if (Array.isArray(rawTags)) {
        hasSaleTag = rawTags.some(
          (t) =>
            t && t.toString().trim().toLowerCase() === "sale",
        );
      } else if (typeof rawTags === "string") {
        hasSaleTag = rawTags
          .split(",")
          .some(
            (t) =>
              t && t.toString().trim().toLowerCase() === "sale",
          );
      }
    }
    const showSaleBadge = !!hasSaleTag;

    const btnAdded = getTranslation(
      "added_btn_label",
      customConfig.wishlistPageAddedBtnLabel,
    );
    const btnLabel = getTranslation(
      "btn_label",
      customConfig.wishlistPageBtnLabel,
    );
    const soldOut = getTranslation("sold_out", "Sold out");
    let buttonHtml = "";
    if (!isAvailable) {
      buttonHtml = `
              <button class="wishlist__add-to-cart sold-out" disabled>
${escapeHtml(soldOut)}
              </button>
            `;
    } else if (
      customConfig.storeType === "wholesale" &&
      !CUSTOMER_ID
    ) {
      buttonHtml = `
              <button class="wishlist__add-to-cart" 
  style="background: ${customConfig.wishlistPageBtnBgColor}; color: ${customConfig.wishlistPageBtnTextColor}" 
  onclick="window.location.href='${storeRoot()}account/login'">
  LogIn to add to cart
              </button>
            `;
    } else if (
      customConfig.storeType === "wholesale" &&
      CUSTOMER_ID &&
      !hasAllowedTag()
    ) {
      buttonHtml = `
              <button class="wishlist__add-to-cart" 
  style="background: ${customConfig.wishlistPageBtnBgColor}; color: ${customConfig.wishlistPageBtnTextColor}" 
  onclick="window.location.href='${productUrl(data.product_handle, item.variantId)}'">
  Quick View
              </button>
            `;
    } else {
      buttonHtml = `
              <button class="wishlist__add-to-cart" 
  style="background: ${isInCart ? customConfig.wishlistPageAddedBtnBgColor : customConfig.wishlistPageBtnBgColor}; color: ${customConfig.wishlistPageBtnTextColor}" 
  onclick="toggleCart('${item.variantId}', this, ${isInCart})">
  ${isInCart ? btnAdded : btnLabel}
              </button>
            `;
    }

    const priceHtml = customConfig.storeType === "wholesale" && customConfig.hidePriceGuest && !CUSTOMER_ID ? "" : item.price_html_override ? item.price_html_override : `<div class="wishlist__price"><span class="wishlist__price--current">${formatPrice(price)}</span>${isDiscounted ? `<s class="wishlist__price--compare" style="margin-left: 8px; color: #888; text-decoration: line-through; font-size: 0.9em;">${formatPrice(compareAtPrice)}</s>` : ""}</div>`;
    return { data, imgSrc, showSaleBadge, buttonHtml, priceHtml };
  }

  function renderWishlist(items) {
    items = (items || []).filter(item => /^\d+$/.test(String(item.variantId)));
    const container = document.getElementById("wishlist-grid-container");
    if (!container) {
      console.error(
        "Wishlist Container #wishlist-grid-container NOT found in DOM!",
      );
      return;
    }

    const title = getTranslation("page_title", customConfig.wishlistPageTitle || "My Wishlist");
    const emptyMsg = getTranslation(
      "empty_message",
      customConfig.emptyWishlistText || "Your wishlist is empty.",
    );
    const shopNow = getTranslation(
      "shop_now",
      customConfig.shopNowBtnText || "Shop Now",
    );
    const shopNowUrl = /^(\/(?!\/)|https?:\/\/)/i.test(customConfig.shopNowBtnUrl || "") ? customConfig.shopNowBtnUrl : "/collections/all";
    const emptyTextColor = customConfig.emptyWishlistTextColor || "#555555";
    const shopNowBg = customConfig.shopNowBtnBgColor || "#000000";
    const shopNowText = customConfig.shopNowBtnTextColor || "#ffffff";

    if (!items || items.length === 0) {
      container.innerHTML = `
            <header class="section-header" style="position: relative; text-align: ${customConfig.wishlistPageTitleAlignment || "center"}; margin-bottom: 30px;">
                <h1 class="wishlist__title-page" style=" padding-right: 50px;">${escapeHtml(title)}</h1>
                ${getShareButtonHtml()}
            </header>
            <div class="wishlist__empty-message" style="color: ${emptyTextColor};">${escapeHtml(emptyMsg)} <br><br> <a href="${escapeHtml(shopNowUrl)}" class="button button--primary" style="background-color: ${shopNowBg}; color: ${shopNowText}; border-color: ${shopNowBg};">${escapeHtml(shopNow)}</a></div>`;

      bindShareButton();
      return;
    }

    container.innerHTML = `
            <header class="section-header" style="position: relative; text-align: ${customConfig.wishlistPageTitleAlignment || "center"}; margin-bottom: 30px;">
                <h1 class="wishlist__title-page" style=" padding-right: 50px;">${escapeHtml(title)}</h1>
                ${getShareButtonHtml()}
            </header>
            <div class="wishlist__grid" style="--wishlist-card-border-color: ${customConfig.productCardBorderColor || "#e8e8e8"}; --wishlist-card-border-style: ${customConfig.productCardBorderStyle || "solid"}; --wishlist-card-border-width: ${customConfig.productCardBorderWidth !== undefined ? customConfig.productCardBorderWidth : 1}px; --wishlist-card-border-radius: ${customConfig.productCardBorderRadius !== undefined ? customConfig.productCardBorderRadius : 8}px;">
                ${items
                  .map((item) => {
                    const { data, imgSrc, showSaleBadge, buttonHtml, priceHtml } = cardParts(item);
                    const variantTitle = data.title || data.variant_title;
                    const removeLabel = `Remove ${[data.product_title || "item", variantTitle !== "Default Title" && variantTitle].filter(Boolean).join(" — ")} from wishlist`;
                    return `
                        <div class="wishlist__item" data-variant-id="${item.variantId}" style="cursor: pointer;" onclick="if(!event.target.closest('button') && !event.target.closest('a')) window.location.href='${productUrl(data.product_handle, item.variantId)}'">
                            <button type="button" class="wishlist__remove-btn" aria-label="${escapeHtml(removeLabel)}" onclick="removeFromWishlist('${item.variantId}')" style="color: ${customConfig.wishlistPageRemoveIconColor}">
                                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                            </button>
                            <div class="wishlist__image-wrapper">
                                ${showSaleBadge ? '<span class="wishlist__sale-badge">ON SALE</span>' : ""}
                                <img src="${escapeHtml(imgSrc)}" class="wishlist__image" alt="${escapeHtml(data.product_title)}" width="600" height="900" loading="lazy">
                            </div>
                            <div class="wishlist__content">
                                <a href="${productUrl(data.product_handle, item.variantId)}" class="wishlist__title">${escapeHtml(data.product_title)}</a>
                                <p class="wishlist__variant-title">${escapeHtml(data.title !== "Default Title" ? data.title : "")}</p>
                                <div class="wishlist__price-wrapper" style="margin-bottom: 10px;">
                                    ${priceHtml}
                                </div>
                                ${buttonHtml}
                            </div>
                        </div>
                    `;
                  })
                  .join("")}
            </div>
        `;

    bindShareButton();
  }

  window.removeFromWishlist = async (variantId) => {
    const removalKey = String(variantId);
    if (pendingRemovals.has(removalKey)) return;
    pendingRemovals.add(removalKey);
    const itemEl = document.querySelector(
      `.wishlist__item[data-variant-id="${variantId}"]`,
    );
    const removeButton = itemEl?.querySelector(".wishlist__remove-btn");
    const container = document.getElementById("wishlist-grid-container");
    container?.querySelector(".wishlist__action-error")?.remove();
    if (removeButton) { removeButton.disabled = true; removeButton.setAttribute("aria-busy", "true"); }
    if (itemEl) itemEl.style.opacity = "0.5";

    try {
      let removedHandle = null;
      try {
        const cachedItems = JSON.parse(localStorage.getItem('shopify_wishlist_data')) || [];
        const match = cachedItems.find(i => i.variantId && i.variantId.toString() === variantId.toString());
        if (match && match.variantItem) {
          removedHandle = match.variantItem.product_handle;
        }
      } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }

      const res = await fetch(`${APP_URL}/wishlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: CUSTOMER_ID,
          sessionId: getSessionId(),
          variantId: variantId,
          status: "remove",
        }),
      });

      const responseData = await res.json().catch(() => ({}));
      if (!res.ok || responseData.error) throw new Error(responseData.error || "Unable to remove item");

      // Update local storage and UI
      let wishlist = JSON.parse(localStorage.getItem(WISHLIST_KEY)) || [];
      wishlist = wishlist.filter((id) => id.toString() !== variantId.toString());
      
      let wishlistHandles = JSON.parse(localStorage.getItem(WISHLIST_KEY + '_handles')) || [];
      if (removedHandle) {
        wishlistHandles = wishlistHandles.filter((h) => h !== removedHandle);
      }

      let cachedData = JSON.parse(localStorage.getItem('shopify_wishlist_data')) || [];
      cachedData = cachedData.filter((i) => i && i.variantId && i.variantId.toString() !== variantId.toString());

      // If backend returned items, keep synced with database
      if (responseData.items && Array.isArray(responseData.items)) {
        wishlist = responseData.items.map(i => i.variantId.toString());
        wishlistHandles = responseData.items.map(i => i.variantItem?.product_handle).filter(Boolean);
        cachedData = responseData.items;
      }

      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
      localStorage.setItem(WISHLIST_KEY + '_handles', JSON.stringify(wishlistHandles));
      localStorage.setItem('shopify_wishlist_data', JSON.stringify(cachedData));

      // Update header count badges
      document.querySelectorAll('.wishlist-count-badge, .header-wishlist-count, [data-wishlist-count]').forEach(badge => {
        badge.textContent = wishlist.length;
        badge.style.display = wishlist.length > 0 ? 'flex' : 'none';
      });

      window.dispatchEvent(new CustomEvent("wishlist:changed"));
      document.dispatchEvent(new CustomEvent("wishlist:changed"));
      document.dispatchEvent(new CustomEvent("wishlist:updated"));

      // Instantly remove from UI instead of reloading everything
      if (itemEl) {
        itemEl.remove();
      }

      // If no items left, show the empty message
      // Same empty state as the first render (checked Shop Now link, share button).
      if (wishlist.length === 0) renderWishlist([]);
    } catch (err) {
      console.error("Remove Error:", err);
      if (itemEl) itemEl.style.opacity = "1";
      if (container) {
        const error = document.createElement("p");
        error.className = "wishlist__action-error";
        error.setAttribute("role", "alert");
        const translated = window.wishlist_translations?.remove_error;
        error.textContent = typeof translated === "string" && !translated.includes("translation missing") ? translated : "Couldn't remove this item. Please try again.";
        container.prepend(error);
      }
    } finally {
      pendingRemovals.delete(removalKey);
      if (removeButton?.isConnected) { removeButton.disabled = false; removeButton.removeAttribute("aria-busy"); }
    }
  };

  window.toggleCart = async (variantId, btn, isInCart) => {
    btn.disabled = true;
    btn.innerText = isInCart ? "Removing..." : "Adding...";

    try {
      const url = isInCart ? "/cart/change.js" : "/cart/add.js";

      // Try to find Dawn's drawer/popup to request appropriate sections
      let cartComponent = null;
      let formData = new FormData();

      if (isInCart) {
        formData.append("id", variantId.toString());
        formData.append("quantity", "0");
      } else {
        formData.append("id", variantId.toString());
        formData.append("quantity", "1");
        formData.append("properties[_eventType]", "PURCHASE");
        if (currentWishlistId) {
          formData.append("properties[_wishlistId]", currentWishlistId);
        }
      }

      cartComponent =
        document.querySelector("cart-drawer") ||
        document.querySelector("cart-notification") ||
        document.querySelector("#CartDrawer") ||
        document.querySelector(".cart-drawer") ||
        document.querySelector(".drawer--cart");

      let sectionsToFetch = [];
      if (
        cartComponent &&
        typeof cartComponent.getSectionsToRender === "function"
      ) {
        try {
          sectionsToFetch = cartComponent
            .getSectionsToRender()
            .map((s) => s.id);
        } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
      }
      if (!sectionsToFetch || sectionsToFetch.length === 0) {
        sectionsToFetch = [
          "cart-drawer",
          "cart-icon-bubble",
          "cart-live-region-text",
        ];
      }
      formData.append("sections", sectionsToFetch.join(","));
      formData.append("sections_url", window.location.pathname);

      const response = await fetch(url, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "X-Requested-With": "XMLHttpRequest",
        },
        body: formData,
      });

      if (response.ok) {
        const parsedState = await response.json();

        const btnAdded = getTranslation(
          "added_btn_label",
          customConfig.wishlistPageAddedBtnLabel,
        );
        const btnAdd = getTranslation(
          "btn_label",
          customConfig.wishlistPageBtnLabel,
        );
        btn.innerText = isInCart ? btnAdd : btnAdded;
        if (!isInCart) {
          btn.style.background = customConfig.wishlistPageAddedBtnBgColor;
          // Log to Analytics silently
          fetch(`${APP_URL}/wishlist`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              customerId: CUSTOMER_ID,
              sessionId: getSessionId(),
              variantId: variantId,
              status: "cart_add",
            }),
          }).catch((err) => console.error("Analytics Error:", err));
        } else {
          btn.style.background = "";
        }
        btn.disabled = false;
        btn.setAttribute(
          "onclick",
          `toggleCart('${variantId}', this, ${!isInCart})`,
        );

        // 1. Safe Section HTML replacement (ONLY targeting cart drawer & icon elements, NEVER header)
        if (parsedState && parsedState.sections) {
          Object.entries(parsedState.sections).forEach(([sectionId, html]) => {
            if (sectionId.includes("header")) return; // NEVER touch header section

            const target =
              document.getElementById(`shopify-section-${sectionId}`) ||
              document.querySelector(`[data-section-id="${sectionId}"]`) ||
              (sectionId !== "header" && document.getElementById(sectionId)) ||
              document.querySelector(`.${sectionId}`);

            if (target) {
              const doc = new DOMParser().parseFromString(html, "text/html");
              const matchInDoc =
                doc.getElementById(target.id) ||
                doc.querySelector(`#${sectionId}`) ||
                doc.body.firstElementChild;
              if (matchInDoc) {
                target.innerHTML = matchInDoc.innerHTML;
              } else if (doc.body.innerHTML) {
                target.innerHTML = doc.body.innerHTML;
              }
            }
          });
        }

        // 2. Always update local cart IDs and Header Cart Count Badges
        if (parsedState.items) {
          currentCartIds = parsedState.items.map((item) =>
            item.variant_id.toString(),
          );
        }
        if (parsedState.item_count !== undefined) {
          updateHeaderCartCount(parsedState.item_count);
        }

        // 3. Handle empty state toggling for Web Components & theme drawers
        const drawers = document.querySelectorAll(
          "cart-drawer, #cart-drawer, #CartDrawer, .drawer--cart, .cart-drawer, #cart-notification, cart-notification",
        );
        drawers.forEach((drawer) => {
          if (parsedState.item_count === 0) {
            drawer.classList.add("is-empty");
          } else {
            drawer.classList.remove("is-empty");
          }
        });

        // 4. Trigger native cartComponent render if available
        if (
          cartComponent &&
          typeof cartComponent.renderContents === "function"
        ) {
          try {
            cartComponent.renderContents(parsedState);
          } catch (e) {
            console.error("renderContents Error:", e);
          }
        }

        // 5. ALWAYS dispatch cart events so theme drawers & badges update on both ADD and REMOVE
        try {
          document.dispatchEvent(
            new CustomEvent("cart:refresh", {
              bubbles: true,
              detail: { cart: parsedState },
            }),
          );
          document.dispatchEvent(
            new CustomEvent("cart:updated", {
              bubbles: true,
              detail: { cart: parsedState },
            }),
          );
          document.dispatchEvent(
            new CustomEvent("cart:change", {
              bubbles: true,
              detail: { cart: parsedState },
            }),
          );
          document.body.dispatchEvent(
            new CustomEvent("afterCartLoad.liquidAjaxCart", {
              detail: { cart: parsedState },
            }),
          );
        } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }

        // Schedule background syncCartState to guarantee 100% accurate button & count states
        setTimeout(syncCartState, 200);
        setTimeout(syncCartState, 800);

        // 6. Open Cart Drawer ONLY when adding item to cart
        if (!isInCart) {
          let openedNatively = false;
          if (cartComponent && typeof cartComponent.open === "function") {
            try {
              cartComponent.open(btn);
              openedNatively = true;
            } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
          }

          if (drawers.length > 0 && !openedNatively) {
            drawers.forEach((drawer) => {
              if (typeof drawer.open === "function") {
                try {
                  drawer.open(btn);
                  openedNatively = true;
                } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
              }
            });
          }

          if (!openedNatively) {
            const cartTrigger = document.querySelector(
              'a[href*="/cart"], button[aria-controls*="cart"], button[aria-controls*="Cart"], .header__icon--cart, .site-header__cart, [data-cart-drawer-toggle], .cart-link, .js-drawer-open-right',
            );
            if (cartTrigger) {
              try {
                cartTrigger.click();
              } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
            }
          }

          try {
            document.dispatchEvent(
              new CustomEvent("cart:open", {
                bubbles: true,
                detail: { cart: parsedState, open: true },
              }),
            );
            document.dispatchEvent(
              new CustomEvent("cart-drawer:open", { bubbles: true }),
            );
            document.dispatchEvent(
              new CustomEvent("theme:cart:open", { bubbles: true }),
            );
          } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
        }
      } else {
        let errDesc = "Cart Update Failed";
        try {
          const errData = await response.json();
          if (errData.description) errDesc = errData.description;
        } catch (e) { /* Optional theme integration or legacy data may be unavailable. */ }
        throw new Error(errDesc);
      }
    } catch (err) {
      console.error("Cart Toggle Error:", err);
      if (err.message && err.message.toLowerCase().includes("sold out")) {
        btn.innerText = getTranslation("sold_out", "Sold out");
        btn.classList.add("sold-out");
        btn.disabled = true;
        return;
      }
      btn.innerText = "Error";
      setTimeout(() => {
        btn.disabled = false;
        const btnAdded = getTranslation(
          "added_btn_label",
          customConfig.wishlistPageAddedBtnLabel,
        );
        const btnLabel = getTranslation(
          "btn_label",
          customConfig.wishlistPageBtnLabel,
        );
        btn.innerText = isInCart ? btnAdded : btnLabel;
      }, 2000);
    }
  };

  fetchWishlist();
})();
