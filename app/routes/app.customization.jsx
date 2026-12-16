import PropTypes from "prop-types";
import {
  useActionData,
  useLoaderData,
  Form,
  useNavigation,
  useBlocker,
} from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useAppBridge } from "@shopify/app-bridge-react";
import { GET_MAIN_THEME } from "../graphQl/query";
import analyticsStyles from "../styles/analytics.css?url";
import { CARD_ICON_BACKGROUNDS, CARD_ICON_DEFAULTS, normalizeCardIcon } from "../utils/card-icon";
import { PDP_EXCLUDE_MAX, ICON_PATHS, PDP_CART_POSITIONS, PDP_IMAGE_CORNERS, isImagePosition, PDP_BUTTON_STYLES, PDP_BUTTON_TYPES, SAVE_COUNT_MINIMUMS, WISHLIST_ICONS, CUSTOM_ICON_MAX_BYTES, cleanCustomIcon, normalizePdpDesign } from "../utils/pdp-design";

export const links = () => [{ rel: "stylesheet", href: analyticsStyles }];

export const loader = async ({ request }) => {
  const { session, admin } = await authenticate.admin(request);
  const url = new URL(request.url);
  const shopParam = url.searchParams.get("shop");
  const shop = session.shop;

  const themeResponse = await admin.graphql(GET_MAIN_THEME);
  const jsonRes = await themeResponse.json();
  const themeId = jsonRes.data.themes.edges[0]?.node.id.split("/").pop();
  const storeName = shop.replace(".myshopify.com", "");
  const editThemeUrl = `https://admin.shopify.com/store/${storeName}/themes/${themeId}/editor`;

  // Verify shop match if param is provided
  if (shopParam && shopParam !== shop) {
    throw new Response("Unauthorized shop", { status: 401 });
  }

  const customization = await db.customization.findUnique({
    where: { shop },
  });

  return {
    editThemeUrl,
    customization: customization || {
      cardIconColor: "#ff4d4d",
      cardIconPosition: "top-right",
      ...CARD_ICON_DEFAULTS,
      headerIconColor: "#000000",
      headerCountBgColor: "#ff4d4d",
      headerCountTextColor: "#ffffff",
      headerCountOffsetX: 0,
      headerCountOffsetY: 3,
      pdpBtnLabel: "ADD TO WISHLIST",
      pdpBtnAddedLabel: "ADDED TO WISHLIST",
      pdpBtnBgColor: "#000000",
      pdpBtnTextColor: "#ffffff",
      wishlistPageTitle: "My Wishlist",
      wishlistPageTitleAlignment: "center",
      wishlistPageFont: "inherit",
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
      shareBtnBgColor: "#000000",
      shareBtnIconColor: "#ffffff",
      shareBtnPosition: "bottom-right",
      shareBtnOffsetX: 30,
      shareBtnOffsetY: 30,
      productCardGridGap: 5,
      productCardGridMobile: 2,
      productCardGridTablet: 3,
      productCardGridDesktop: 4,
      productCardBorderColor: "#e8e8e8",
      productCardBorderStyle: "solid",
      productCardBorderWidth: 1,
      productCardBorderRadius: 8,
      storeType: "retail",
      allowCustomer: "",
      hidePriceGuest: false,
      ...normalizePdpDesign(),
    },
  };
};

export const action = async ({ request }) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const data = Object.fromEntries(formData);
  const shop = session.shop;
  const shopParam = new URL(request.url).searchParams.get("shop");

  if (shopParam && shopParam !== shop) {
    throw new Response("Unauthorized shop", { status: 401 });
  }

  const updatedCustomization = await db.customization.upsert({
    where: { shop: session.shop },
    update: {
      cardIconColor: data.cardIconColor,
      cardIconPosition: data.cardIconPosition || "top-right",
      ...normalizeCardIcon(data),
      headerIconColor: data.headerIconColor,
      headerCountBgColor: data.headerCountBgColor,
      headerCountTextColor: data.headerCountTextColor,
      headerCountOffsetX: parseInt(data.headerCountOffsetX, 10) || 0,
      headerCountOffsetY: parseInt(data.headerCountOffsetY, 10) || 0,
      pdpBtnLabel: data.pdpBtnLabel,
      pdpBtnAddedLabel: data.pdpBtnAddedLabel,
      pdpBtnBgColor: data.pdpBtnBgColor,
      pdpBtnTextColor: data.pdpBtnTextColor,
      pdpBtnIconColor: data.pdpBtnIconColor || "#ffffff",
      wishlistPageTitle: data.wishlistPageTitle,
      wishlistPageTitleAlignment: data.wishlistPageTitleAlignment,
      wishlistPageFont: data.wishlistPageFont,
      wishlistPageBtnLabel: data.wishlistPageBtnLabel,
      wishlistPageAddedBtnLabel: data.wishlistPageAddedBtnLabel,
      wishlistPageBtnBgColor: data.wishlistPageBtnBgColor,
      wishlistPageAddedBtnBgColor: data.wishlistPageAddedBtnBgColor,
      wishlistPageBtnTextColor: data.wishlistPageBtnTextColor,
      wishlistPageRemoveIconColor: data.wishlistPageRemoveIconColor,
      emptyWishlistText: data.emptyWishlistText,
      emptyWishlistTextColor: data.emptyWishlistTextColor,
      shopNowBtnText: data.shopNowBtnText,
      shopNowBtnUrl: data.shopNowBtnUrl,
      shopNowBtnBgColor: data.shopNowBtnBgColor,
      shopNowBtnTextColor: data.shopNowBtnTextColor,
      shareBtnBgColor: data.shareBtnBgColor,
      shareBtnIconColor: data.shareBtnIconColor,
      shareBtnPosition: data.shareBtnPosition,
      shareIconStyle: data.shareIconStyle,
      fixedShareIconColor: data.fixedShareIconColor,
      shareBtnOffsetX: intOr(data.shareBtnOffsetX, 30),
      shareBtnOffsetY: intOr(data.shareBtnOffsetY, 30),
      productCardGridGap: parseInt(data.productCardGridGap, 10) || 5,
      productCardGridMobile: parseInt(data.productCardGridMobile, 10) || 2,
      productCardGridTablet: parseInt(data.productCardGridTablet, 10) || 3,
      productCardGridDesktop: parseInt(data.productCardGridDesktop, 10) || 4,
      productCardBorderColor: data.productCardBorderColor,
      productCardBorderStyle: data.productCardBorderStyle,
      productCardBorderWidth: parseInt(data.productCardBorderWidth, 10) || 0,
      productCardBorderRadius: parseInt(data.productCardBorderRadius, 10) || 0,
      storeType: data.storeType || "retail",
      allowCustomer: data.allowCustomer || "",
      hidePriceGuest:
        data.hidePriceGuest === "on" ||
        data.hidePriceGuest === "true" ||
        data.hidePriceGuest === true,
      showToast:
        data.showToast === "on" ||
        data.showToast === "true" ||
        data.showToast === true,
      toastSavedText: data.toastSavedText || "Item Saved",
      toastRemovedText: data.toastRemovedText || "Item Removed",
      toastBgColor: data.toastBgColor || "#ffffff",
      toastTextColor: data.toastTextColor || "#333333",
      ...normalizePdpDesign(data),
    },
    create: {
      shop: session.shop,
      cardIconColor: data.cardIconColor,
      cardIconPosition: data.cardIconPosition || "top-right",
      ...normalizeCardIcon(data),
      headerIconColor: data.headerIconColor,
      headerCountBgColor: data.headerCountBgColor,
      headerCountTextColor: data.headerCountTextColor,
      headerCountOffsetX: parseInt(data.headerCountOffsetX, 10) || 0,
      headerCountOffsetY: parseInt(data.headerCountOffsetY, 10) || 0,
      pdpBtnLabel: data.pdpBtnLabel,
      pdpBtnAddedLabel: data.pdpBtnAddedLabel,
      pdpBtnBgColor: data.pdpBtnBgColor,
      pdpBtnTextColor: data.pdpBtnTextColor,
      pdpBtnIconColor: data.pdpBtnIconColor || "#ffffff",
      wishlistPageTitle: data.wishlistPageTitle,
      wishlistPageTitleAlignment: data.wishlistPageTitleAlignment,
      wishlistPageFont: data.wishlistPageFont,
      wishlistPageBtnLabel: data.wishlistPageBtnLabel,
      wishlistPageAddedBtnLabel: data.wishlistPageAddedBtnLabel,
      wishlistPageBtnBgColor: data.wishlistPageBtnBgColor,
      wishlistPageAddedBtnBgColor:
        data.wishlistPageAddedBtnBgColor || "#4CAF50",
      wishlistPageBtnTextColor: data.wishlistPageBtnTextColor,
      wishlistPageRemoveIconColor: data.wishlistPageRemoveIconColor,
      emptyWishlistText: data.emptyWishlistText,
      emptyWishlistTextColor: data.emptyWishlistTextColor,
      shopNowBtnText: data.shopNowBtnText,
      shopNowBtnUrl: data.shopNowBtnUrl,
      shopNowBtnBgColor: data.shopNowBtnBgColor,
      shopNowBtnTextColor: data.shopNowBtnTextColor,
      shareBtnBgColor: data.shareBtnBgColor,
      shareBtnIconColor: data.shareBtnIconColor,
      shareBtnPosition: data.shareBtnPosition || "bottom-right",
      shareIconStyle: data.shareIconStyle || "nodes",
      fixedShareIconColor: data.fixedShareIconColor || "#000000",
      shareBtnOffsetX: intOr(data.shareBtnOffsetX, 30),
      shareBtnOffsetY: intOr(data.shareBtnOffsetY, 30),
      productCardGridGap: parseInt(data.productCardGridGap, 10) || 5,
      productCardGridMobile: parseInt(data.productCardGridMobile, 10) || 2,
      productCardGridTablet: parseInt(data.productCardGridTablet, 10) || 3,
      productCardGridDesktop: parseInt(data.productCardGridDesktop, 10) || 4,
      productCardBorderColor: data.productCardBorderColor || "#e8e8e8",
      productCardBorderStyle: data.productCardBorderStyle || "solid",
      productCardBorderWidth: parseInt(data.productCardBorderWidth, 10) || 0,
      productCardBorderRadius: parseInt(data.productCardBorderRadius, 10) || 0,
      storeType: data.storeType || "retail",
      allowCustomer: data.allowCustomer || "",
      hidePriceGuest:
        data.hidePriceGuest === "on" ||
        data.hidePriceGuest === "true" ||
        data.hidePriceGuest === true,
      showToast:
        data.showToast === "on" ||
        data.showToast === "true" ||
        data.showToast === true,
      toastSavedText: data.toastSavedText || "Item Saved",
      toastRemovedText: data.toastRemovedText || "Item Removed",
      toastBgColor: data.toastBgColor || "#ffffff",
      toastTextColor: data.toastTextColor || "#333333",
      ...normalizePdpDesign(data),
    },
  });

  return { success: true, customization: updatedCustomization };
};

// A whole number from the form, or the fallback when the field is empty or not a number (0 stays 0).
function intOr(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
}

export default function Customization() {
  const { customization, editThemeUrl } = useLoaderData();
  const actionData = useActionData();
  const navigation = useNavigation();
  const shopify = useAppBridge();
  const resetModalRef = useRef(null);

  const isSaving = navigation.state === "submitting";

  const [formState, setFormState] = useState(customization);
  const [activeTab, setActiveTab] = useState("cards");
  // Switching Placement back to "Near cart button" restores the last cart position.
  const lastCartPosition = useRef(customization.pdpBtnPosition && !isImagePosition(customization.pdpBtnPosition) ? customization.pdpBtnPosition : "below");
  const lastImagePosition = useRef(isImagePosition(customization.pdpBtnPosition) ? customization.pdpBtnPosition : "image");
  useEffect(() => {
    if (!formState.pdpBtnPosition) return;
    if (isImagePosition(formState.pdpBtnPosition)) lastImagePosition.current = formState.pdpBtnPosition;
    else lastCartPosition.current = formState.pdpBtnPosition;
  });
  const onImage = isImagePosition(formState.pdpBtnPosition);
  // The theme setup steps stay open until the merchant hides them; that choice is remembered.
  const [setupOpen, setSetupOpen] = useState(true);
  useEffect(() => {
    try { if (localStorage.getItem("wg-appearance-setup") === "hidden") setSetupOpen(false); } catch { /* storage blocked */ }
  }, []);
  const onSetupToggle = (event) => {
    const open = event.currentTarget.open;
    setSetupOpen(open);
    try { localStorage.setItem("wg-appearance-setup", open ? "shown" : "hidden"); } catch { /* storage blocked */ }
  };

  // Interactive preview states
  const [previewMode, setPreviewMode] = useState("grid");
  const [pdpAdded, setPdpAdded] = useState(false);
  const [gridItems, setGridItems] = useState([
    {
      id: 1,
      name: "Silk Slip Dress",
      price: "$240.00",
      added: true,
      image: "👗",
    },
    {
      id: 2,
      name: "Gold Statement Ring",
      price: "$180.00",
      added: false,
      image: "💍",
    },
    {
      id: 3,
      name: "Cashmere Knit Sweater",
      price: "$320.00",
      added: false,
      image: "🧥",
    },
  ]);
  const [wishlistItems, setWishlistItems] = useState([
    { id: 1, name: "Silk Slip Dress", price: "$240.00", image: "👗" },
    { id: 2, name: "Gold Statement Ring", price: "$180.00", image: "💍" },
  ]);
  const [toastActive, setToastActive] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [showEmptyWishlist, setShowEmptyWishlist] = useState(false);

  // Unsaved-changes tracking for the sticky publish bar: compare with what was last published.
  const savedSnapshot = useRef(JSON.stringify(customization));
  const [, markPublished] = useState(0);
  const isDirty = JSON.stringify(formState) !== savedSnapshot.current;
  const discardChanges = () => setFormState(JSON.parse(savedSnapshot.current));

  useEffect(() => {
    if (actionData?.success) {
      savedSnapshot.current = JSON.stringify(formState);
      markPublished((n) => n + 1);
      shopify.toast.show("Customization saved successfully!");
    }
    // formState is read at the moment the save comes back; later edits are new changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionData, shopify]);

  // Sync preview mode with active customizer tab
  useEffect(() => {
    if (activeTab === "cards") {
      setPreviewMode("grid");
    } else if (activeTab === "buttons") {
      setPreviewMode("pdp");
    } else if (activeTab === "header") {
      setPreviewMode("grid"); // the header with the counter is on top of the grid preview
    } else if (activeTab === "page") {
      setPreviewMode("wishlist");
    } else if (activeTab === "more") {
      setPreviewMode("grid"); // save/remove messages show on the collection grid
    }
  }, [activeTab]);

  const handleReset = () => {
    resetModalRef.current?.showOverlay();
  };

  const confirmReset = () => {
    setFormState({
      cardIconColor: "#ff4d4d",
      cardIconPosition: "top-right",
      ...CARD_ICON_DEFAULTS,
      headerIconColor: "#000000",
      headerCountBgColor: "#ff4d4d",
      headerCountTextColor: "#ffffff",
      headerCountOffsetX: 0,
      headerCountOffsetY: 3,
      pdpBtnLabel: "ADD TO WISHLIST",
      pdpBtnAddedLabel: "ADDED TO WISHLIST",
      pdpBtnBgColor: "#000000",
      pdpBtnTextColor: "#ffffff",
      pdpBtnIconColor: "#ffffff",
      wishlistPageTitle: "My Wishlist",
      wishlistPageTitleAlignment: "center",
      wishlistPageFont: "inherit",
      wishlistPageBtnLabel: "Add to Cart",
      wishlistPageAddedBtnLabel: "Added to Cart",
      wishlistPageBtnBgColor: "#000000",
      wishlistPageBtnTextColor: "#ffffff",
      wishlistPageRemoveIconColor: "#ff4d4d",
      emptyWishlistText: "Your wishlist is empty.",
      emptyWishlistTextColor: "#555555",
      shopNowBtnText: "Shop Now",
      shopNowBtnUrl: "/collections/all",
      shopNowBtnBgColor: "#000000",
      shopNowBtnTextColor: "#ffffff",
      shareBtnBgColor: "#000000",
      shareBtnIconColor: "#ffffff",
      shareBtnPosition: "bottom-right",
      shareIconStyle: "nodes",
      fixedShareIconColor: "#000000",
      shareBtnOffsetX: 30,
      shareBtnOffsetY: 30,
      productCardGridGap: 5,
      productCardGridMobile: 2,
      productCardGridTablet: 3,
      productCardGridDesktop: 4,
      productCardBorderColor: "#e8e8e8",
      productCardBorderStyle: "solid",
      productCardBorderWidth: 1,
      productCardBorderRadius: 8,
      storeType: "retail",
      allowCustomer: "",
      hidePriceGuest: false,
      showToast: true,
      toastSavedText: "Item Saved",
      toastRemovedText: "Item Removed",
      toastBgColor: "#ffffff",
      toastTextColor: "#333333",
      ...normalizePdpDesign(),
    });
    resetModalRef.current?.hideOverlay();
    shopify.toast.show("Defaults applied. Click Publish changes to keep them.");
  };

  // "Your own" needs the not-saved image; without it the server would quietly fall back to the heart.
  const handlePublish = (event) => {
    if (formState.wishlistIcon === "custom" && !formState.customIconEmpty) {
      event.preventDefault();
      setActiveTab("buttons");
      shopify.toast.show("Upload your icon for \"Not saved\", or pick another icon, before publishing.", { isError: true });
    }
  };

  // Warn before leaving the page with changes that are not published yet.
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    isDirty && !isSaving && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("You have changes that are not published. Leave this page and lose them?")) blocker.proceed();
    else blocker.reset();
  }, [blocker]);
  useEffect(() => {
    if (!isDirty) return undefined;
    const warn = (event) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [isDirty]);

  const handleFieldChange = (name, value) => {
    setFormState((prev) => ({ ...prev, [name]: value }));
  };

  const triggerToast = (msg) => {
    if (formState.showToast !== false) {
      setToastMessage(msg);
      setToastActive(true);
      setTimeout(() => setToastActive(false), 2500);
    }
  };

  const handlePdpHeartClick = () => {
    const willAdd = !pdpAdded;
    setPdpAdded(willAdd);
    triggerToast(
      willAdd
        ? formState.toastSavedText || "Item Saved"
        : formState.toastRemovedText || "Item Removed",
    );
  };

  const handleGridHeartClick = (itemId) => {
    setGridItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const nextState = !item.added;
          triggerToast(
            nextState
              ? formState.toastSavedText || "Item Saved"
              : formState.toastRemovedText || "Item Removed",
          );
          return { ...item, added: nextState };
        }
        return item;
      }),
    );
  };

  const handleWishlistRemove = (itemId) => {
    setWishlistItems((prev) => prev.filter((item) => item.id !== itemId));
    triggerToast(formState.toastRemovedText || "Item Removed");
  };

  // Safe defaults for forms
  const showToast = formState.showToast !== false;
  const toastSavedText = formState.toastSavedText || "Item Saved";
  const toastRemovedText = formState.toastRemovedText || "Item Removed";
  const toastBgColor = formState.toastBgColor || "#ffffff";
  const toastTextColor = formState.toastTextColor || "#333333";
  const pdpBtnIconColor = formState.pdpBtnIconColor || "#ffffff";

  // Calculate wishlist count inside preview
  const activeGridItemsCount = gridItems.filter((i) => i.added).length;
  const activeWishlistItemsCount = wishlistItems.length;
  const activePdpItemCount = pdpAdded ? 1 : 0;
  const totalPreviewWishCount =
    activeGridItemsCount + activeWishlistItemsCount + activePdpItemCount;

  const getShareBtnStyle = () => {
    const pos = formState.shareBtnPosition || "bottom-right";
    const style = {
      position: "absolute",
      backgroundColor: formState.shareBtnBgColor,
      color: formState.shareBtnIconColor,
      zIndex: 10,
      width: "40px",
      height: "40px",
      borderRadius: "50%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      border: "none",
      padding: 0,
      boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
      cursor: "pointer",
      transition: "all 0.3s cubic-bezier(0.4, 0, 0.2, 1)",
    };

    const offsetX = parseInt(formState.shareBtnOffsetX, 10) || 30;
    const offsetY = parseInt(formState.shareBtnOffsetY, 10) || 30;

    const ox = `${offsetX}px`;
    const oy = pos.includes("top") ? `${offsetY + 70}px` : `${offsetY}px`;

    if (pos.includes("top")) style.top = oy;
    else style.bottom = oy;

    if (pos.includes("left")) style.left = ox;
    else style.right = ox;

    return style;
  };

  return (
    <CustomIconContext.Provider value={{ empty: formState.customIconEmpty || "", filled: formState.customIconFilled || "" }}>
    <s-page inlineSize="large" heading="Appearance">
      <PremiumStyles />

      <div className="customizer-main-wrap">
        <div className="ap-head">
          <h1 className="dashboard-title">Appearance</h1>
          <p className="dashboard-subtitle">
            How the wishlist hearts, buttons and page look in your store. Change
            a setting, check the preview, then click Publish.
          </p>
        </div>
        {/* Theme setup: the app embed and wishlist page must be added once in the theme editor. */}
        <details className="ap-setup" open={setupOpen} onToggle={onSetupToggle}>
          <summary>
            <span>
              <strong>Set up in your theme</strong>
              <small>Do this once so the wishlist shows in your store.</small>
            </span>
          </summary>
          <ol className="ap-steps">
            <li>
              <span className="et-step">1</span>
              <div>
                <strong>Turn on the wishlist hearts</strong>
                <small>
                  In the theme editor, switch on <b>Wishlist Auto-Inject</b> and
                  click Save.
                </small>
              </div>
              <button
                type="button"
                className="report-btn"
                onClick={() =>
                  window.open(`${editThemeUrl}?context=apps`, "_blank")
                }
              >
                Open theme editor ↗
              </button>
            </li>
            <li>
              <span className="et-step">2</span>
              <div>
                <strong>Add the wishlist page</strong>
                <small>
                  On the wishlist page, click Add block, pick{" "}
                  <b>Wishlist Page</b> and Save.
                </small>
              </div>
              <button
                type="button"
                className="report-btn"
                onClick={() =>
                  window.open(
                    `${editThemeUrl}?previewPath=%2Fpages%2Fwishlist`,
                    "_blank",
                  )
                }
              >
                Open wishlist page ↗
              </button>
            </li>
            <li>
              <span className="et-step">3</span>
              <div>
                <strong>Wishlist in customer accounts</strong>
                <small>
                  Optional. In Settings → Checkout → Customize, open the{" "}
                  <b>Profile</b> page, add the <b>Wishlist Growth</b> block and
                  Save.
                </small>
              </div>
            </li>
          </ol>
          <p className="ap-setup-note">
            Can&apos;t find it? Online Store → Themes → Customize → App embeds
            (left sidebar) → Wishlist Auto-Inject.
          </p>
        </details>

        {/* Store areas as colour cards (same look as the dashboard KPI cards); they switch the settings below. */}
        <div className="sf-cards sf-cards--5" role="tablist" aria-label="Where in your store">
          {[
            ["cards", "grid", "Collections", "rose", `Heart · ${String(formState.cardIconPosition || "top-right").split("-").map((w) => w[0].toUpperCase() + w.slice(1)).join(" ")}`],
            ["buttons", "bag", "Product page", "indigo", onImage ? `On image · ${(PDP_IMAGE_CORNERS.find((o) => o.value === formState.pdpBtnPosition) || PDP_IMAGE_CORNERS[0]).label}` : (PDP_CART_POSITIONS.find((o) => o.value === (formState.pdpBtnPosition || "below")) || PDP_CART_POSITIONS[0]).label],
            ["header", "arrowUp", "Header", "amber", "Heart & counter"],
            ["page", "file", "Wishlist page", "green", formState.wishlistPageTitle || "My Wishlist"],
            ["more", "bell", "Messages", "sky", formState.showToast === false ? "Pop-ups off" : "Pop-ups on"],
          ].map(([id, icon, label, tone, value]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeTab === id}
              className={`sf-card sf-card--${tone}${activeTab === id ? " is-active" : ""}`}
              onClick={() => setActiveTab(id)}
            >
              <span className="sf-card-icon"><PremiumIcon name={icon} size={16} style={{ marginRight: 0, verticalAlign: "middle" }} /></span>
              <span className="sf-card-label">{label}</span>
              <span className="sf-card-value">{value}</span>
            </button>
          ))}
        </div>

        <div className="customization-layout">
          {/* Left Side: Settings Panel */}
          <div className="settings-panel">
            <Form method="POST" className="settings-form" onSubmit={handlePublish}>
              {/* Cards & Grid Tab */}
              <div
                style={{ display: activeTab === "cards" ? "block" : "none" }}
              >
                <s-section>
                  <div className="premium-card form-group-card">
                    <h3 className="form-group-title">Heart on product cards</h3>

                    <ColorField
                      label="Heart Icon Color"
                      name="cardIconColor"
                      value={formState.cardIconColor}
                      onChange={handleFieldChange}
                    />

                    <SegmentedControlField
                      label="Heart Icon Position"
                      name="cardIconPosition"
                      options={[
                        { label: "Top Right", value: "top-right" },
                        { label: "Top Left", value: "top-left" },
                        { label: "Bottom Right", value: "bottom-right" },
                        { label: "Bottom Left", value: "bottom-left" },
                      ]}
                      value={formState.cardIconPosition}
                      onChange={handleFieldChange}
                    />

                    <ChoiceCards
                      label="Heart Background"
                      hint="Keeps the heart visible on dark product photos. White circle works on every photo."
                      name="cardIconBackground"
                      options={CARD_ICON_BACKGROUNDS}
                      value={formState.cardIconBackground || "circle"}
                      onChange={handleFieldChange}
                      renderArt={(value) => (
                        <span className={`heart-bg-art bg-${value}`}>
                          <span className="heart-bg-dot">
                            <WishIcon icon={formState.wishlistIcon} size={14} color={formState.cardIconOutlineColor || "#121212"} filled={false} />
                          </span>
                        </span>
                      )}
                    />

                    <ColorField
                      label="Heart Outline Color (not saved yet)"
                      name="cardIconOutlineColor"
                      value={formState.cardIconOutlineColor || "#121212"}
                      onChange={handleFieldChange}
                    />

                    <s-divider />

                    <h4 className="sub-group-title">Product Card Borders</h4>
                    <div className="grid-2-col">
                      <ColorField
                        label="Border Color"
                        name="productCardBorderColor"
                        value={formState.productCardBorderColor}
                        onChange={handleFieldChange}
                      />
                      <SelectField
                        label="Border Style"
                        name="productCardBorderStyle"
                        value={formState.productCardBorderStyle}
                        onChange={handleFieldChange}
                        options={[
                          { label: "Solid Line", value: "solid" },
                          { label: "Dashed Line", value: "dashed" },
                          { label: "Dotted Line", value: "dotted" },
                          { label: "No Border", value: "none" },
                        ]}
                      />
                    </div>

                    <div className="grid-2-col">
                      <SliderField
                        label="Border Width (px)"
                        name="productCardBorderWidth"
                        min={0}
                        max={6}
                        value={formState.productCardBorderWidth}
                        onChange={handleFieldChange}
                      />
                      <SliderField
                        label="Border Radius (px)"
                        name="productCardBorderRadius"
                        min={0}
                        max={24}
                        value={formState.productCardBorderRadius}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <s-divider />

                    <h4 className="sub-group-title">Grid Layout Columns</h4>
                    <SliderField
                      label="Grid Gap spacing (px)"
                      name="productCardGridGap"
                      min={2}
                      max={30}
                      value={formState.productCardGridGap}
                      onChange={handleFieldChange}
                    />

                    <div className="grid-3-col">
                      <SelectField
                        label="Mobile Cols"
                        name="productCardGridMobile"
                        value={formState.productCardGridMobile}
                        onChange={handleFieldChange}
                        options={[
                          { label: "1 Col", value: 1 },
                          { label: "2 Cols", value: 2 },
                        ]}
                      />
                      <SelectField
                        label="Tablet Cols"
                        name="productCardGridTablet"
                        value={formState.productCardGridTablet}
                        onChange={handleFieldChange}
                        options={[
                          { label: "2 Cols", value: 2 },
                          { label: "3 Cols", value: 3 },
                          { label: "4 Cols", value: 4 },
                        ]}
                      />
                      <SelectField
                        label="Desktop Cols"
                        name="productCardGridDesktop"
                        value={formState.productCardGridDesktop}
                        onChange={handleFieldChange}
                        options={[
                          { label: "3 Cols", value: 3 },
                          { label: "4 Cols", value: 4 },
                          { label: "5 Cols", value: 5 },
                        ]}
                      />
                    </div>
                  </div>
                </s-section>
              </div>

              {/* Buttons & Badge Tab */}
              <div
                style={{ display: activeTab === "buttons" ? "block" : "none" }}
              >
                <s-section>
                  <div className="premium-card form-group-card">
                    <h3 className="form-group-title">Product page button</h3>

                    <div className="grid-2-col">
                      <TextField
                        label="Button Label (Normal)"
                        name="pdpBtnLabel"
                        value={formState.pdpBtnLabel}
                        onChange={handleFieldChange}
                      />
                      <TextField
                        label="Button Label (Added)"
                        name="pdpBtnAddedLabel"
                        value={formState.pdpBtnAddedLabel}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div className="grid-3-col">
                      <ColorField
                        label="Button Background"
                        name="pdpBtnBgColor"
                        value={formState.pdpBtnBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Button Text"
                        name="pdpBtnTextColor"
                        value={formState.pdpBtnTextColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Button Heart Icon"
                        name="pdpBtnIconColor"
                        value={formState.pdpBtnIconColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <s-divider />

                    <h4 className="sub-group-title">Button design</h4>
                    <ChoiceCards
                      label="Placement"
                      hint="Next to your theme's Add to cart, or as a round icon on the product photo."
                      name="pdpPlacement"
                      options={[{ value: "cart", label: "Near cart button" }, { value: "image", label: "On product image" }]}
                      value={onImage ? "image" : "cart"}
                      onChange={(_, value) => handleFieldChange("pdpBtnPosition", value === "image" ? lastImagePosition.current : lastCartPosition.current)}
                      columns={2}
                      submit={false}
                      renderArt={(value) => <PlacementArt placement={value} color={formState.pdpBtnBgColor || "#000000"} />}
                    />
                    <input type="hidden" name="pdpBtnPosition" value={formState.pdpBtnPosition || "below"} />
                    {onImage ? (
                      <>
                        <ChoiceCards
                          label="Corner on the photo"
                          hint="A round icon button on the main product photo. Pick the corner that does not cover your product or badges."
                          name="pdpImageCorner"
                          options={PDP_IMAGE_CORNERS}
                          value={formState.pdpBtnPosition}
                          onChange={(_, value) => handleFieldChange("pdpBtnPosition", value)}
                          columns={4}
                          submit={false}
                          renderArt={(value) => <CornerArt corner={value} color={formState.pdpBtnBgColor || "#000000"} />}
                        />
                        <p className="choice-tip">
                          On the photo the button is always a round icon, so only the Wishlist icon below applies. The product photo is found automatically on most themes; if none is found, the button goes below the cart button instead.
                        </p>
                        <div className="premium-field-wrapper">
                          <label className="premium-label" htmlFor="pdpMediaSelector">Photo area (optional)</label>
                          <input
                            type="text"
                            id="pdpMediaSelector"
                            name="pdpMediaSelector"
                            className="premium-text-input"
                            placeholder=".product-gallery"
                            maxLength={PDP_EXCLUDE_MAX}
                            value={formState.pdpMediaSelector || ""}
                            onChange={(e) => handleFieldChange("pdpMediaSelector", e.target.value)}
                            aria-describedby="pdpMediaSelector-help"
                          />
                          <p className="premium-field-desc" id="pdpMediaSelector-help">
                            Leave empty. Only if the button does not appear on your product photo, enter the CSS selector of your theme&apos;s photo area here.
                          </p>
                          {!selectorIsValid(formState.pdpMediaSelector) && (
                            <p className="premium-field-desc" role="alert" style={{ color: "#b42318" }}>This is not a valid CSS selector, so the store will ignore it.</p>
                          )}
                        </div>
                      </>
                    ) : (
                      <ChoiceCards
                        label="Position"
                        hint="Where the button sits next to your theme's Add to cart."
                        name="pdpBtnPositionChoice"
                        options={PDP_CART_POSITIONS}
                        value={formState.pdpBtnPosition || "below"}
                        onChange={(_, value) => handleFieldChange("pdpBtnPosition", value)}
                        columns={4}
                        submit={false}
                        renderArt={(value) => <PositionArt position={value} color={formState.pdpBtnBgColor || "#000000"} iconOnly={formState.pdpBtnType === "icon"} />}
                      />
                    )}
                    {(formState.pdpBtnPosition === "above" || formState.pdpBtnPosition === "below" || !formState.pdpBtnPosition) && formState.pdpBtnType === "icon" && (
                      <p className="choice-tip">
                        Tip: an icon on its own looks best beside the cart button. <button type="button" className="choice-tip-link" onClick={() => handleFieldChange("pdpBtnPosition", "right")}>Move it to the right</button>
                      </p>
                    )}
                    {(formState.pdpBtnPosition === "left" || formState.pdpBtnPosition === "right") && formState.pdpBtnType !== "icon" && (
                      <p className="choice-tip">
                        Tip: beside the cart button, <button type="button" className="choice-tip-link" onClick={() => handleFieldChange("pdpBtnType", "icon")}>Only icon</button> looks cleanest. If your theme has no room there, the button moves below.
                      </p>
                    )}
                    {!onImage && (
                      <>
                    <ChoiceCards
                      label="Button type"
                      name="pdpBtnType"
                      options={PDP_BUTTON_TYPES}
                      value={formState.pdpBtnType || "icon_text"}
                      onChange={handleFieldChange}
                      columns={3}
                      renderArt={(value) => <ButtonArt type={value} formState={formState} />}
                    />
                    <ChoiceCards
                      label="Button style"
                      hint="Outline and Plain use your Button Background colour for the text and icon."
                      name="pdpBtnStyle"
                      options={PDP_BUTTON_STYLES}
                      value={formState.pdpBtnStyle || "solid"}
                      onChange={handleFieldChange}
                      columns={3}
                      renderArt={(value) => <ButtonArt style={value} formState={formState} />}
                    />
                      </>
                    )}
                    {onImage && (
                      <>
                        <input type="hidden" name="pdpBtnType" value={formState.pdpBtnType || "icon_text"} />
                        <input type="hidden" name="pdpBtnStyle" value={formState.pdpBtnStyle || "solid"} />
                      </>
                    )}
                    {/* Hidden while "Near cart button" is chosen, but still sent so it is kept. */}
                    {!onImage && <input type="hidden" name="pdpMediaSelector" value={formState.pdpMediaSelector || ""} />}
                    <ChoiceCards
                      label="Wishlist icon"
                      hint="Used on the product page button, product card hearts and the header."
                      name="wishlistIcon"
                      options={WISHLIST_ICONS}
                      value={formState.wishlistIcon || "heart"}
                      onChange={handleFieldChange}
                      columns={4}
                      renderArt={(value) => (
                        value === "custom" && !formState.customIconEmpty
                          ? <span className="choice-icon-art choice-upload-art" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg></span>
                          : <span className="choice-icon-art"><WishIcon icon={value} size={26} color={formState.cardIconColor || "#ff4d4d"} filled={value === (formState.wishlistIcon || "heart")} /></span>
                      )}
                    />
                    <input type="hidden" name="customIconEmpty" value={formState.customIconEmpty || ""} />
                    <input type="hidden" name="customIconFilled" value={formState.customIconEmpty ? formState.customIconFilled || "" : ""} />
                    {formState.wishlistIcon === "custom" && (
                      <div className="icon-upload-panel">
                        <div className="icon-upload-grid">
                          <IconUpload
                            label="Not saved"
                            hint="Shown before a shopper saves. Required."
                            value={formState.customIconEmpty || ""}
                            onChange={(value) => handleFieldChange("customIconEmpty", value)}
                          />
                          <IconUpload
                            label="Saved"
                            hint="Shown after saving. Optional: without it the same icon is used."
                            value={formState.customIconFilled || ""}
                            disabled={!formState.customIconEmpty}
                            onChange={(value) => handleFieldChange("customIconFilled", value)}
                          />
                        </div>
                        <p className="premium-field-desc">
                          PNG, WebP or SVG, up to {Math.round(CUSTOM_ICON_MAX_BYTES / 1024)} KB each. A square image with a transparent background looks best (for example 64×64 px). It is shown at icon size on product cards, the product page button and the header.
                        </p>
                      </div>
                    )}

                    <s-divider />

                    <div className={`count-card${formState.pdpShowSaveCount ? " is-on" : ""}`}>
                      <div className="count-card-head">
                        <div>
                          <h4 className="sub-group-title" style={{ margin: 0 }}>Saved-by count</h4>
                          <p className="premium-field-desc">Show how many shoppers saved the product. Social proof that helps a shopper decide.</p>
                        </div>
                        <label className="ios-toggle-switch" aria-label="Show how many shoppers saved the product">
                          <input
                            type="checkbox"
                            name="pdpShowSaveCount"
                            checked={Boolean(formState.pdpShowSaveCount)}
                            onChange={(e) => handleFieldChange("pdpShowSaveCount", e.target.checked)}
                          />
                          <span className="ios-toggle-slider"></span>
                        </label>
                      </div>
                      <div className="count-card-sample" aria-hidden="true">
                        <ButtonArt formState={{ ...formState, pdpShowSaveCount: true }} count={23} wide />
                      </div>
                      <input type="hidden" name="pdpSaveCountMin" value={formState.pdpSaveCountMin ?? 5} />
                      {formState.pdpShowSaveCount && (
                        <div className="count-card-min">
                          <span className="premium-label" id="pdpSaveCountMin-label">Show the count from</span>
                          <div className="count-chips" role="radiogroup" aria-labelledby="pdpSaveCountMin-label">
                            {SAVE_COUNT_MINIMUMS.map(value => {
                              const active = (formState.pdpSaveCountMin ?? 5) === value;
                              return (
                                <button key={value} type="button" role="radio" aria-checked={active} className={`count-chip${active ? " is-active" : ""}`} onClick={() => handleFieldChange("pdpSaveCountMin", value)}>
                                  {value}+ {value === 1 ? "shopper" : "shoppers"}
                                </button>
                              );
                            })}
                          </div>
                          <p className="premium-field-desc">Below this number nothing shows, so a new product never says (1).</p>
                        </div>
                      )}
                    </div>

                    <s-divider />

                    <div className="premium-field-wrapper">
                      <label className="premium-label" htmlFor="pdpExcludeSelector">Don&apos;t show the button inside</label>
                      <input
                        type="text"
                        id="pdpExcludeSelector"
                        name="pdpExcludeSelector"
                        className="premium-text-input"
                        placeholder="#upsell-products, .product-addons"
                        maxLength={PDP_EXCLUDE_MAX}
                        value={formState.pdpExcludeSelector || ""}
                        onChange={(e) => handleFieldChange("pdpExcludeSelector", e.target.value)}
                        aria-describedby="pdpExcludeSelector-help"
                      />
                      <p className="premium-field-desc" id="pdpExcludeSelector-help">
                        Cart drawers, cart pop-ups and the cart page are skipped automatically. If your theme shows extra products somewhere else (for example an upsell block), add its CSS selector here; separate several with commas.
                      </p>
                      {!selectorIsValid(formState.pdpExcludeSelector) && (
                        <p className="premium-field-desc" role="alert" style={{ color: "#b42318" }}>This is not a valid CSS selector, so the store will ignore it.</p>
                      )}
                    </div>
                  </div>

                </s-section>
              </div>

              {/* Header Tab */}
              <div style={{ display: activeTab === "header" ? "block" : "none" }}>
                <s-section>
                  <div className="premium-card form-group-card">
                    <h3 className="form-group-title">
                      <PremiumIcon name="arrowUp" size={18} /> Header heart and
                      counter
                    </h3>

                    <div className="grid-3-col">
                      <ColorField
                        label="Navbar Heart Color"
                        name="headerIconColor"
                        value={formState.headerIconColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Badge Background"
                        name="headerCountBgColor"
                        value={formState.headerCountBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Badge Text Color"
                        name="headerCountTextColor"
                        value={formState.headerCountTextColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <s-divider />

                    <h4 className="sub-group-title">Badge Position Offset</h4>
                    <div className="grid-2-col">
                      <SliderField
                        label="Horizontal Offset X"
                        name="headerCountOffsetX"
                        min={-15}
                        max={15}
                        value={formState.headerCountOffsetX}
                        onChange={handleFieldChange}
                      />
                      <SliderField
                        label="Vertical Offset Y"
                        name="headerCountOffsetY"
                        min={-15}
                        max={15}
                        value={formState.headerCountOffsetY}
                        onChange={handleFieldChange}
                      />
                    </div>
                  </div>
                </s-section>
              </div>

              {/* Wishlist page tab */}
              <div style={{ display: activeTab === "page" ? "block" : "none" }}>
                <s-section>
                  <div className="premium-card form-group-card">
                    <h3 className="form-group-title">
                      <PremiumIcon name="file" size={18} /> Wishlist page
                    </h3>

                    <div className="grid-2-col">
                      <TextField
                        label="Page Header Title"
                        name="wishlistPageTitle"
                        value={formState.wishlistPageTitle}
                        onChange={handleFieldChange}
                      />
                      <SegmentedControlField
                        label="Title Alignment"
                        name="wishlistPageTitleAlignment"
                        options={[
                          { label: "Align Left", value: "left" },
                          { label: "Align Center", value: "center" },
                          { label: "Align Right", value: "right" },
                        ]}
                        value={formState.wishlistPageTitleAlignment}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div className="grid-2-col">
                      <SelectField
                        label="Page Typography Font"
                        name="wishlistPageFont"
                        value={formState.wishlistPageFont}
                        onChange={handleFieldChange}
                        options={[
                          {
                            label: "Inherit (Theme Default)",
                            value: "inherit",
                          },
                          {
                            label: "Baskerville, Georgia, serif",
                            value: "Georgia, serif",
                          },
                          {
                            label: "Inter, sans-serif",
                            value: "Inter, sans-serif",
                          },
                          {
                            label: "Outfit, sans-serif",
                            value: "Outfit, sans-serif",
                          },
                          {
                            label: "Arial, sans-serif",
                            value: "Arial, sans-serif",
                          },
                          {
                            label: "Helvetica, sans-serif",
                            value: "Helvetica, sans-serif",
                          },
                          {
                            label: "Monospace Typo",
                            value: "Courier New, monospace",
                          },
                        ]}
                      />
                      <ColorField
                        label="Remove Icon (X) Color"
                        name="wishlistPageRemoveIconColor"
                        value={formState.wishlistPageRemoveIconColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <ChoiceCards
                      label="Remove Icon (X) Background"
                      hint="Keeps the X visible on dark product photos on the wishlist page."
                      name="wishlistPageRemoveBg"
                      options={CARD_ICON_BACKGROUNDS}
                      value={formState.wishlistPageRemoveBg || "circle"}
                      onChange={handleFieldChange}
                      renderArt={(value) => (
                        <span className={`heart-bg-art bg-${value}`}>
                          <span className="heart-bg-dot" style={{ color: formState.wishlistPageRemoveIconColor || "#ff4d4d" }}>
                            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                          </span>
                        </span>
                      )}
                    />

                    <s-divider />

                    <h4 className="sub-group-title">Wishlist Card Actions</h4>
                    <div className="grid-2-col">
                      <TextField
                        label="Add to Cart Text"
                        name="wishlistPageBtnLabel"
                        value={formState.wishlistPageBtnLabel}
                        onChange={handleFieldChange}
                      />
                      <TextField
                        label="Added to Cart Text"
                        name="wishlistPageAddedBtnLabel"
                        value={formState.wishlistPageAddedBtnLabel}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div className="grid-3-col">
                      <ColorField
                        label="Action Button Background"
                        name="wishlistPageBtnBgColor"
                        value={formState.wishlistPageBtnBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Added Button Background"
                        name="wishlistPageAddedBtnBgColor"
                        value={formState.wishlistPageAddedBtnBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Action Button Text Color"
                        name="wishlistPageBtnTextColor"
                        value={formState.wishlistPageBtnTextColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <s-divider />

                    <div className="wishlist-empty-state-header">
                      <h4 className="sub-group-title">
                        Empty State Customization
                      </h4>
                      <label
                        className="checkbox-subtext-label"
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "13px",
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          id="preview-empty-wishlist"
                          checked={showEmptyWishlist}
                          onChange={(e) =>
                            setShowEmptyWishlist(e.target.checked)
                          }
                        />
                        <span>Preview empty state in mockup</span>
                      </label>
                    </div>

                    <div className="grid-2-col">
                      <TextField
                        label="Empty Message"
                        name="emptyWishlistText"
                        value={formState.emptyWishlistText}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Empty Message Text Color"
                        name="emptyWishlistTextColor"
                        value={formState.emptyWishlistTextColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div className="grid-2-col">
                      <TextField
                        label="Shop Now Button text"
                        name="shopNowBtnText"
                        value={formState.shopNowBtnText}
                        onChange={handleFieldChange}
                      />
                      <TextField
                        label="Shop Now Button URL link"
                        name="shopNowBtnUrl"
                        value={formState.shopNowBtnUrl}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div className="grid-2-col">
                      <ColorField
                        label="Shop Now Button Background"
                        name="shopNowBtnBgColor"
                        value={formState.shopNowBtnBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Shop Now Button Text Color"
                        name="shopNowBtnTextColor"
                        value={formState.shopNowBtnTextColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <s-divider />

                    <h4 className="sub-group-title">Floating Share Button</h4>
                    <div className="grid-2-col">
                      <ColorField
                        label="Share Button Background"
                        name="shareBtnBgColor"
                        value={formState.shareBtnBgColor}
                        onChange={handleFieldChange}
                      />
                      <ColorField
                        label="Share Button Icon Color"
                        name="shareBtnIconColor"
                        value={formState.shareBtnIconColor}
                        onChange={handleFieldChange}
                      />
                    </div>

                    <div
                      className="grid-2-col"
                      style={{ marginBottom: "16px" }}
                    >
                      <SelectField
                        label="Share Icon Style"
                        name="shareIconStyle"
                        options={[
                          {
                            label: "Connected Nodes (Default)",
                            value: "nodes",
                          },
                          { label: "Arrow Up (iOS Style)", value: "arrow_up" },
                        ]}
                        onChange={handleFieldChange}
                        value={formState.shareIconStyle}
                      />
                      {formState.shareIconStyle === "arrow_up" && (
                        <ColorField
                          label="Fixed Icon Color"
                          name="fixedShareIconColor"
                          value={formState.fixedShareIconColor}
                          onChange={handleFieldChange}
                        />
                      )}
                    </div>

                    <div className="grid-3-col">
                      <SelectField
                        label="Float Position"
                        name="shareBtnPosition"
                        options={[
                          { label: "Bottom Right", value: "bottom-right" },
                          { label: "Bottom Left", value: "bottom-left" },
                          { label: "Top Right", value: "top-right" },
                          { label: "Top Left", value: "top-left" },
                        ]}
                        onChange={handleFieldChange}
                        value={formState.shareBtnPosition}
                      />
                      <TextField
                        type="number"
                        label="Margin X (px)"
                        name="shareBtnOffsetX"
                        value={formState.shareBtnOffsetX.toString()}
                        onChange={handleFieldChange}
                      />
                      <TextField
                        type="number"
                        label="Margin Y (px)"
                        name="shareBtnOffsetY"
                        value={formState.shareBtnOffsetY.toString()}
                        onChange={handleFieldChange}
                      />
                    </div>
                  </div>
                </s-section>
              </div>

              {/* Messages & access tab: save/remove messages and wholesale access */}
              <div style={{ display: activeTab === "more" ? "block" : "none" }}>
                <s-section>
                  <div className="premium-card form-group-card">
                    <h3 className="form-group-title">
                      <PremiumIcon name="bell" size={18} /> Save and remove
                      messages
                    </h3>

                    <SwitchField
                      label="Enable Live Notification Toasts"
                      description="Provide shoppers with direct reassurance popups when items slide into or out of their wishlist."
                      name="showToast"
                      checked={showToast}
                      onChange={handleFieldChange}
                    />

                    {showToast && (
                      <div className="animate-fade-in">
                        <div className="grid-2-col">
                          <TextField
                            label="Saved Message"
                            name="toastSavedText"
                            value={toastSavedText}
                            onChange={handleFieldChange}
                          />
                          <TextField
                            label="Removed Message"
                            name="toastRemovedText"
                            value={toastRemovedText}
                            onChange={handleFieldChange}
                          />
                        </div>

                        <div className="grid-2-col">
                          <ColorField
                            label="Toast Box Background"
                            name="toastBgColor"
                            value={toastBgColor}
                            onChange={handleFieldChange}
                          />
                          <ColorField
                            label="Toast Box Text Color"
                            name="toastTextColor"
                            value={toastTextColor}
                            onChange={handleFieldChange}
                          />
                        </div>
                      </div>
                    )}
                    {/* Hidden while toasts are off, but still sent so the merchant's text and colours are kept. */}
                    {!showToast && (
                      <>
                        <input type="hidden" name="toastSavedText" value={toastSavedText} />
                        <input type="hidden" name="toastRemovedText" value={toastRemovedText} />
                        <input type="hidden" name="toastBgColor" value={toastBgColor} />
                        <input type="hidden" name="toastTextColor" value={toastTextColor} />
                      </>
                    )}
                  </div>
                  <div
                    className="premium-card form-group-card"
                    style={{ marginTop: "24px" }}
                  >
                    <h3 className="form-group-title">
                      <PremiumIcon name="settings" size={18} /> Who can use the
                      wishlist
                    </h3>

                    <SegmentedControlField
                      label="Store Target Type"
                      name="storeType"
                      value={formState.storeType || "retail"}
                      onChange={handleFieldChange}
                      options={[
                        { label: "Retail (General Store)", value: "retail" },
                        {
                          label: "Wholesale (B2B Accounts)",
                          value: "wholesale",
                        },
                      ]}
                    />

                    {formState.storeType === "wholesale" && (
                      <div className="wholesale-settings-box animate-fade-in">
                        <p className="field-notes">
                          Non-logged-in wholesale clients will be redirected to
                          Log In before they can save or view items.
                        </p>
                        <TagsField
                          label="Authorized Customer Tags"
                          name="allowCustomer"
                          value={formState.allowCustomer || "[]"}
                          onChange={handleFieldChange}
                        />
                        <div style={{ marginTop: "16px" }}>
                          <SwitchField
                            label="Hide Prices for Guests"
                            description="Hide product prices on wishlist page for non-logged-in users."
                            name="hidePriceGuest"
                            checked={
                              formState.hidePriceGuest === true ||
                              formState.hidePriceGuest === "true"
                            }
                            onChange={handleFieldChange}
                          />
                        </div>
                      </div>
                    )}
                    {/* Retail hides the wholesale options; still send them so switching back keeps them. */}
                    {formState.storeType !== "wholesale" && (
                      <>
                        <input type="hidden" name="allowCustomer" value={formState.allowCustomer || ""} />
                        <input type="hidden" name="hidePriceGuest" value={formState.hidePriceGuest === true || formState.hidePriceGuest === "true" ? "true" : "false"} />
                      </>
                    )}
                  </div>
                </s-section>
              </div>

              {/* Bottom Actions Row */}
              <div className={`bottom-actions-row${isDirty ? " is-dirty" : ""}`}>
                <span className="publish-status" role="status" aria-live="polite">
                  <span className="publish-dot" aria-hidden="true" />
                  {isSaving ? "Publishing…" : isDirty ? "Unsaved changes" : "All changes published"}
                </span>
                <span className="publish-actions">
                  <button type="button" className="publish-link" onClick={handleReset}>
                    Reset to default
                  </button>
                  {isDirty && !isSaving && (
                    <button type="button" className="publish-secondary" onClick={discardChanges}>
                      Discard
                    </button>
                  )}
                  <button type="submit" className="publish-primary" disabled={isSaving}>
                    {isSaving ? "Publishing…" : "Publish changes"}
                  </button>
                </span>
              </div>
            </Form>
          </div>

          {/* Right Side: Interactive Store Mockup (WOW component) */}
          <div className="preview-sidebar">
            <div className="preview-sticky-container">
              <div className="preview-header-meta">
                <div className="badge-live-dot">
                  <span className="live-dot"></span>
                  <span className="live-text">PREVIEW</span>
                </div>
                <p className="preview-subtitle-text">
                  Updates as you change settings. Click a heart or button to try it.
                </p>
              </div>

              <div className="preview-browser-frame">
                {/* Browser bar */}
                <div className="browser-top-bar">
                  <div className="browser-circles">
                    <span className="circle"></span>
                    <span className="circle"></span>
                    <span className="circle"></span>
                  </div>
                  <div className="browser-address">
                    <span>your-luxury-boutique.myshopify.com</span>
                  </div>
                  <div className="browser-reload">↻</div>
                </div>

                {/* View selectors */}
                <div className="browser-preview-tabs">
                  <button
                    type="button"
                    className={`preview-tab-btn ${previewMode === "grid" ? "active" : ""}`}
                    onClick={() => setPreviewMode("grid")}
                  >
                    Collection Grid
                  </button>
                  <button
                    type="button"
                    className={`preview-tab-btn ${previewMode === "pdp" ? "active" : ""}`}
                    onClick={() => setPreviewMode("pdp")}
                  >
                    Product page
                  </button>
                  <button
                    type="button"
                    className={`preview-tab-btn ${previewMode === "wishlist" ? "active" : ""}`}
                    onClick={() => setPreviewMode("wishlist")}
                  >
                    Wishlist page
                  </button>
                </div>

                {/* Mock Shopify Store Canvas */}
                <div className="mock-store-canvas">
                  {/* Store Header Navigation */}
                  <header className="mock-header-nav">
                    <span className="mock-brand-logo">L A R O C H E</span>
                    <nav className="mock-nav-links">
                      <span>Shop</span>
                      <span>Exclusive</span>
                      <span>Curated</span>
                    </nav>

                    <div className="mock-nav-actions">
                      {/* Header Heart Wishlist Icon */}
                      <div className="mock-nav-heart-wrapper">
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          width="20"
                          height="20"
                          fill={formState.headerIconColor || "#111111"}
                        >
                          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                        </svg>
                        <span
                          className="mock-nav-badge-bubble"
                          style={{
                            backgroundColor:
                              formState.headerCountBgColor || "#ff4d4d",
                            color: formState.headerCountTextColor || "#ffffff",
                            transform: `translate(${formState.headerCountOffsetX || 0}px, ${-(formState.headerCountOffsetY || 3)}px)`,
                          }}
                        >
                          {totalPreviewWishCount}
                        </span>
                      </div>

                      {/* Mock Cart Bag */}
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="feather feather-shopping-bag"
                        style={{ color: "#111111" }}
                      >
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
                        <line x1="3" y1="6" x2="21" y2="6"></line>
                        <path d="M16 10a4 4 0 0 1-8 0"></path>
                      </svg>
                    </div>
                  </header>

                  {/* Main preview body */}
                  <div
                    className="preview-canvas-content"
                    style={{
                      fontFamily:
                        formState.wishlistPageFont === "inherit"
                          ? "inherit"
                          : formState.wishlistPageFont,
                    }}
                  >
                    {/* Mode 1: Product Grid */}
                    {previewMode === "grid" && (
                      <div className="mock-grid-wrapper animate-fade-in">
                        <div className="mock-view-headline">
                          Featured Collection
                        </div>
                        <div
                          className="mock-grid-layout"
                          style={{
                            gap: `${formState.productCardGridGap || 5}px`,
                          }}
                        >
                          {gridItems.map((item) => (
                            <div
                              key={item.id}
                              className="mock-product-card"
                              style={{
                                borderColor:
                                  formState.productCardBorderColor || "#e8e8e8",
                                borderStyle:
                                  formState.productCardBorderStyle || "solid",
                                borderWidth: `${formState.productCardBorderWidth ?? 1}px`,
                                borderRadius: `${formState.productCardBorderRadius ?? 8}px`,
                                transition: "all 0.3s ease",
                              }}
                            >
                              <div className="mock-card-img-container">
                                <span className="mock-product-emoji">
                                  {item.image}
                                </span>

                                {/* Customizable heart overlay button */}
                                <button
                                  type="button"
                                  className={`mock-heart-overlay-btn ${formState.cardIconPosition || "top-right"} bg-${formState.cardIconBackground || "circle"}`}
                                  onClick={() => handleGridHeartClick(item.id)}
                                  style={{
                                    transition:
                                      "transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
                                  }}
                                >
                                  <WishIcon
                                    icon={formState.wishlistIcon}
                                    size={16}
                                    color={item.added ? formState.cardIconColor || "#ff4d4d" : formState.cardIconOutlineColor || "#121212"}
                                    filled={item.added}
                                  />
                                </button>
                              </div>
                              <div className="mock-card-info">
                                <span className="mock-item-name">
                                  {item.name}
                                </span>
                                <span className="mock-item-price">
                                  {item.price}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Mode 2: Product Detail Page */}
                    {previewMode === "pdp" && (
                      <div className="mock-pdp-wrapper animate-fade-in">
                        <div className="mock-pdp-cols">
                          <div className="mock-pdp-img-col">
                            <div className="mock-pdp-large-img">
                              <span style={{ fontSize: "48px" }}>👗</span>
                            </div>
                            {onImage && (
                              <button
                                type="button"
                                className={`mock-pdp-image-heart is-${formState.pdpBtnPosition}`}
                                onClick={handlePdpHeartClick}
                                aria-label={pdpAdded ? "Remove from wishlist" : "Add to wishlist"}
                                aria-pressed={pdpAdded}
                              >
                                <WishIcon icon={normalizePdpDesign(formState).wishlistIcon} size={16} color={formState.pdpBtnBgColor || "#000000"} filled={pdpAdded} />
                              </button>
                            )}
                          </div>
                          <div className="mock-pdp-meta-col">
                            <span className="mock-pdp-vendor">
                              LA ROCHE EDITORIAL
                            </span>
                            <h2
                              className="mock-pdp-title"
                              style={{ fontSize: "16px", fontWeight: "bold" }}
                            >
                              Silk Slip Dress
                            </h2>
                            <div className="mock-pdp-price">$240.00</div>

                            <div className="mock-pdp-sizes">
                              <span className="size-badge">XS</span>
                              <span className="size-badge active">S</span>
                              <span className="size-badge">M</span>
                              <span className="size-badge">L</span>
                            </div>

                            <PdpPreviewActions
                              formState={formState}
                              added={pdpAdded}
                              onToggle={handlePdpHeartClick}
                              pdpBtnIconColor={pdpBtnIconColor}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Mode 3: Wishlist page */}
                    {previewMode === "wishlist" && (
                      <div className="mock-wishlist-page-wrapper animate-fade-in">
                        {/* Title alignment */}
                        <h2
                          className="mock-wishlist-page-title"
                          style={{
                            textAlign:
                              formState.wishlistPageTitleAlignment || "center",
                            color: "#111111",
                            fontSize: "18px",
                            fontWeight: "bold",
                            marginTop: "8px",
                          }}
                        >
                          {formState.wishlistPageTitle || "My Wishlist"}
                        </h2>

                        {/* Conditional display of empty state or grid */}
                        {showEmptyWishlist || wishlistItems.length === 0 ? (
                          <div className="mock-wishlist-empty-state">
                            <p
                              className="mock-empty-text"
                              style={{
                                color:
                                  formState.emptyWishlistTextColor || "#555555",
                              }}
                            >
                              {formState.emptyWishlistText ||
                                "Your wishlist is empty."}
                            </p>
                            <button
                              type="button"
                              className="mock-empty-cta"
                              onClick={() =>
                                triggerToast("Navigating to shop...")
                              }
                              style={{
                                backgroundColor:
                                  formState.shopNowBtnBgColor || "#000000",
                                color:
                                  formState.shopNowBtnTextColor || "#ffffff",
                              }}
                            >
                              {formState.shopNowBtnText || "Shop Now"}
                            </button>
                          </div>
                        ) : (
                          <div className="mock-wishlist-grid">
                            {wishlistItems.map((item) => (
                              <div key={item.id} className="mock-wishlist-card">
                                {/* Remove item button */}
                                <button
                                  type="button"
                                  className={`mock-wishlist-remove bg-${formState.wishlistPageRemoveBg || "circle"}`}
                                  onClick={() => handleWishlistRemove(item.id)}
                                  style={{
                                    color:
                                      formState.wishlistPageRemoveIconColor ||
                                      "#ff4d4d",
                                  }}
                                >
                                  ✕
                                </button>

                                <div className="mock-wishlist-img-box">
                                  <span className="mock-wishlist-emoji">
                                    {item.image}
                                  </span>
                                </div>
                                <div className="mock-wishlist-details">
                                  <div className="mock-wishlist-name">
                                    {item.name}
                                  </div>
                                  <div className="mock-wishlist-price">
                                    {item.price}
                                  </div>

                                  {/* Add to Cart button */}
                                  <button
                                    type="button"
                                    className="mock-wishlist-atc"
                                    onClick={() =>
                                      triggerToast("Added to Cart!")
                                    }
                                    style={{
                                      backgroundColor:
                                        formState.wishlistPageBtnBgColor ||
                                        "#000000",
                                      color:
                                        formState.wishlistPageBtnTextColor ||
                                        "#ffffff",
                                    }}
                                  >
                                    {formState.wishlistPageBtnLabel ||
                                      "Add to Cart"}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Mock Interactive Toast Alert Popup */}
                    <div
                      className={`preview-toast-widget ${toastActive ? "active" : ""}`}
                      style={{
                        backgroundColor: toastBgColor,
                        color: toastTextColor,
                      }}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        width="14"
                        height="14"
                        fill={toastTextColor}
                        style={{ marginRight: "8px" }}
                      >
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                      </svg>
                      <span>{toastMessage}</span>
                    </div>
                  </div>
                </div>

                {/* Floating share button simulation */}
                {previewMode === "wishlist" && (
                  <button
                    type="button"
                    aria-label="Preview sharing wishlist"
                    style={getShareBtnStyle()}
                    onClick={() => triggerToast("Copied Wishlist Share Link!")}
                  >
                    {formState.shareIconStyle === "arrow_up" ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke={formState.fixedShareIconColor || "#000000"}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
                        <polyline points="16 6 12 2 8 6" />
                        <line x1="12" y1="2" x2="12" y2="15" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <circle cx="18" cy="5" r="3" />
                        <circle cx="6" cy="12" r="3" />
                        <circle cx="18" cy="19" r="3" />
                        <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                        <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
                      </svg>
                    )}
                  </button>
                )}
              </div>

              <div className="simulation-control-row">
                <span className="sim-helper-text">
                  Trigger simulator action:
                </span>
                <button
                  type="button"
                  className="sim-action-btn"
                  onClick={() =>
                    triggerToast(formState.toastSavedText || "Item Saved")
                  }
                >
                  Simulate Save Toast
                </button>
                <button
                  type="button"
                  className="sim-action-btn"
                  onClick={() =>
                    triggerToast(formState.toastRemovedText || "Item Removed")
                  }
                >
                  Simulate Remove Toast
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reset Modal Overlay */}
      <s-modal
        ref={resetModalRef}
        id="reset-modal"
        heading="Reset Customizer Style?"
        accessibilityLabel="Reset customization styles to defaults"
      >
        <s-box padding="base">
          <s-text>
            Revert all colors, label text, and offset metrics back to their
            original defaults. You must click &#39;Publish changes&#39; to
            make these modifications permanent on your storefront.
          </s-text>
        </s-box>
        <s-button
          slot="primary-action"
          onClick={confirmReset}
          variant="primary"
        >
          Reset to Defaults
        </s-button>
        <s-button
          slot="secondary-actions"
          onClick={() => resetModalRef.current?.hideOverlay()}
        >
          Cancel
        </s-button>
      </s-modal>
    </s-page>
    </CustomIconContext.Provider>
  );
}

/* Helper Custom Form Controls */

const PremiumIcon = ({ name, size = 18, style = {} }) => {
  const icons = {
    rocket: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
      </svg>
    ),
    grid: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
        <line x1="3" y1="9" x2="21" y2="9"></line>
        <line x1="9" y1="21" x2="9" y2="9"></line>
      </svg>
    ),
    bag: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path>
        <line x1="3" y1="6" x2="21" y2="6"></line>
        <path d="M16 10a4 4 0 0 1-8 0"></path>
      </svg>
    ),
    settings: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="3"></circle>
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
      </svg>
    ),
    bell: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path>
        <path d="M13.73 21a2 2 0 0 1-3.46 0"></path>
      </svg>
    ),
    file: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path>
        <polyline points="13 2 13 9 20 9"></polyline>
      </svg>
    ),
    arrowUp: (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="12" y1="19" x2="12" y2="5"></line>
        <polyline points="5 12 12 5 19 12"></polyline>
      </svg>
    ),
  };
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        marginRight: "6px",
        verticalAlign: "text-bottom",
        ...style,
      }}
    >
      {icons[name] || icons.grid}
    </span>
  );
};

// The wishlist icon (heart, star or bookmark) in the preview, outlined or filled when saved.
// The merchant's uploaded icons, so every preview icon can show them.
const CustomIconContext = createContext({ empty: "", filled: "" });

const WishIcon = ({ icon, size, color, filled }) => {
  const custom = useContext(CustomIconContext);
  if (icon === "custom" && custom.empty) {
    return <img src={filled && custom.filled ? custom.filled : custom.empty} width={size} height={size} alt="" aria-hidden="true" style={{ display: "block", objectFit: "contain" }} />;
  }
  return <BuiltInIcon icon={icon} size={size} color={color} filled={filled} />;
};
const BuiltInIcon = ({ icon, size, color, filled }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill={filled ? color : "none"}
    stroke={color}
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d={ICON_PATHS[icon] || ICON_PATHS.heart} />
  </svg>
);
WishIcon.propTypes = { icon: PropTypes.string, size: PropTypes.number, color: PropTypes.string, filled: PropTypes.bool };
BuiltInIcon.propTypes = WishIcon.propTypes;

// One upload box for a custom icon: checks type and size, keeps the image as a data URL.
const IconUpload = ({ label, hint, value, onChange, disabled }) => {
  const inputRef = useRef(null);
  const [error, setError] = useState("");
  const pick = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!["image/png", "image/webp", "image/svg+xml"].includes(file.type)) { setError("Use a PNG, WebP or SVG file."); return; }
    if (file.size > CUSTOM_ICON_MAX_BYTES) { setError(`This file is ${Math.ceil(file.size / 1024)} KB. Use one up to ${Math.round(CUSTOM_ICON_MAX_BYTES / 1024)} KB.`); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const clean = cleanCustomIcon(String(reader.result || ""));
      if (!clean) { setError("This image cannot be used. SVG files must not contain scripts or links."); return; }
      setError("");
      onChange(clean);
    };
    reader.onerror = () => setError("The file could not be read.");
    reader.readAsDataURL(file);
  };
  return (
    <div className={`icon-upload${disabled ? " is-disabled" : ""}`}>
      <span className="premium-label">{label}</span>
      <div className="icon-upload-row">
        <span className="icon-upload-preview">{value ? <img src={value} alt="" width="32" height="32" /> : <span aria-hidden="true">—</span>}</span>
        <div className="icon-upload-actions">
          <button type="button" className="icon-upload-btn" disabled={disabled} onClick={() => inputRef.current?.click()}>{value ? "Replace" : "Upload"}</button>
          {value && <button type="button" className="icon-upload-remove" onClick={() => onChange("")}>Remove</button>}
        </div>
        <input ref={inputRef} type="file" accept="image/png,image/webp,image/svg+xml" hidden onChange={pick} aria-label={`${label} icon file`} />
      </div>
      <span className="premium-field-desc">{hint}</span>
      {error && <span className="icon-upload-error" role="alert">{error}</span>}
    </div>
  );
};
IconUpload.propTypes = { label: PropTypes.string.isRequired, hint: PropTypes.string, value: PropTypes.string, onChange: PropTypes.func.isRequired, disabled: PropTypes.bool };


// A row of selectable picture cards (radio group). Each card draws what the option looks like.
const ChoiceCards = ({ label, hint, name, value, options, onChange, renderArt, columns = 3, submit = true }) => (
  <div className="premium-field-wrapper choice-field">
    <span className="premium-label" id={`${name}-label`}>{label}</span>
    {hint && <span className="premium-field-desc choice-hint">{hint}</span>}
    <div className={`choice-cards cols-${columns}`} role="radiogroup" aria-labelledby={`${name}-label`}>
      {options.map(option => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            className={`choice-card${active ? " is-active" : ""}`}
            onClick={() => onChange(name, option.value)}
          >
            <span className="choice-check" aria-hidden="true">
              <svg viewBox="0 0 16 16" width="10" height="10"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </span>
            <span className="choice-art">{renderArt(option.value)}</span>
            <span className="choice-label">{option.label}</span>
          </button>
        );
      })}
    </div>
    {submit && <input type="hidden" name={name} value={value} />}
  </div>
);
ChoiceCards.propTypes = { label: PropTypes.string.isRequired, hint: PropTypes.string, name: PropTypes.string.isRequired, value: PropTypes.string, options: PropTypes.array.isRequired, onChange: PropTypes.func.isRequired, renderArt: PropTypes.func.isRequired, columns: PropTypes.number, submit: PropTypes.bool };

// Mini drawing: product photo with a heart in the corner, or the cart bar with the button.
const PlacementArt = ({ placement, color }) => (
  placement === "image" ? (
    <span className="place-art">
      <span className="place-photo"><span className="place-heart"><WishIcon icon="heart" size={9} color={color} /></span></span>
      <span className="place-lines"><i /><i /><span className="pos-cart" /></span>
    </span>
  ) : (
    <span className="place-art">
      <span className="place-photo" />
      <span className="place-lines"><i /><i /><span className="pos-cart" /><span className="pos-wish" style={{ background: color }} /></span>
    </span>
  )
);
PlacementArt.propTypes = { placement: PropTypes.string, color: PropTypes.string };

// Mini drawing: the product photo with the heart in the chosen corner.
const CornerArt = ({ corner, color }) => (
  <span className="corner-art">
    <span className={`corner-heart is-${corner}`}><WishIcon icon="heart" size={10} color={color} /></span>
  </span>
);
CornerArt.propTypes = { corner: PropTypes.string, color: PropTypes.string };

// Mini drawing: the cart button (grey) and where the wishlist button goes.
const PositionArt = ({ position, color, iconOnly }) => {
  const row = position === "left" || position === "right";
  const wish = <span key="w" className={`pos-wish${row || iconOnly ? " is-square" : ""}`} style={{ background: color }} />;
  const cart = <span key="c" className="pos-cart" />;
  const wishFirst = position === "above" || position === "left";
  return <span className={`pos-art${row ? " is-row" : ""}`}>{wishFirst ? [wish, cart] : [cart, wish]}</span>;
};
PositionArt.propTypes = { position: PropTypes.string, color: PropTypes.string, iconOnly: PropTypes.bool };

// Mini wishlist button in the store's colours; type/style override the saved values.
const ButtonArt = ({ formState, type, style, count, wide }) => {
  const design = normalizePdpDesign({ ...formState, ...(type ? { pdpBtnType: type } : {}), ...(style ? { pdpBtnStyle: style } : {}) });
  const main = formState.pdpBtnBgColor || "#000000";
  const solid = design.pdpBtnStyle === "solid";
  const ink = solid ? formState.pdpBtnTextColor || "#ffffff" : main;
  return (
    <span
      className={`btn-art is-${design.pdpBtnStyle} is-${design.pdpBtnType}${wide ? " is-wide" : ""}`}
      style={{ background: solid ? main : "transparent", color: ink, borderColor: design.pdpBtnStyle === "outline" ? main : "transparent" }}
    >
      {design.pdpBtnType !== "text" && <WishIcon icon={design.wishlistIcon} size={12} color={solid ? formState.pdpBtnIconColor || "#ffffff" : main} />}
      {design.pdpBtnType !== "icon" && <span className="btn-art-text">{formState.pdpBtnLabel || "Add to wishlist"}</span>}
      {count ? <span className="btn-art-count">({count})</span> : null}
    </span>
  );
};
ButtonArt.propTypes = { formState: PropTypes.object.isRequired, type: PropTypes.string, style: PropTypes.string, count: PropTypes.number, wide: PropTypes.bool };

// Product page preview: add to cart and the wishlist button with the chosen position,
// type, style, icon and sample saved-by count.
const PdpPreviewActions = ({ formState, added, onToggle, pdpBtnIconColor }) => {
  const design = normalizePdpDesign(formState);
  const main = formState.pdpBtnBgColor || "#000000";
  const solid = design.pdpBtnStyle === "solid";
  const label = added ? formState.pdpBtnAddedLabel || "ADDED TO WISHLIST" : formState.pdpBtnLabel || "ADD TO WISHLIST";
  const count = design.pdpShowSaveCount ? 23 : null;
  const wish = (
    <button
      key="wish"
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={added}
      className={`mock-pdp-wish-btn is-${design.pdpBtnStyle} is-${design.pdpBtnType}`}
      style={{
        backgroundColor: solid ? main : "transparent",
        color: solid ? formState.pdpBtnTextColor || "#ffffff" : main,
        border: design.pdpBtnStyle === "outline" ? `1px solid ${main}` : "none",
      }}
    >
      {design.pdpBtnType !== "text" && <WishIcon icon={design.wishlistIcon} size={15} color={solid ? pdpBtnIconColor : main} filled={added} />}
      {design.pdpBtnType !== "icon" && <span>{label}</span>}
      {count !== null && <span className="mock-pdp-count">({count})</span>}
    </button>
  );
  const cart = <button key="cart" type="button" className="mock-pdp-atc-btn">Add to Cart</button>;
  if (isImagePosition(design.pdpBtnPosition)) return <div className="mock-pdp-actions">{cart}</div>;
  const row = design.pdpBtnPosition === "left" || design.pdpBtnPosition === "right";
  const wishFirst = design.pdpBtnPosition === "above" || design.pdpBtnPosition === "left";
  return <div className={`mock-pdp-actions${row ? " is-row" : ""}`}>{wishFirst ? [wish, cart] : [cart, wish]}</div>;
};
PdpPreviewActions.propTypes = { formState: PropTypes.object.isRequired, added: PropTypes.bool, onToggle: PropTypes.func, pdpBtnIconColor: PropTypes.string };

const ColorField = ({ label, name, value, onChange }) => (
  <div className="premium-field-wrapper">
    <label className="premium-label" htmlFor={name}>
      {label}
    </label>
    <div className="color-picker-container">
      <div className="color-swatch-circle" style={{ backgroundColor: value }}>
        <input
          type="color"
          id={name}
          name={name}
          value={value}
          onChange={(e) => onChange(name, e.target.value)}
        />
      </div>
      <input
        type="text"
        className="premium-hex-input"
        id={`${name}-hex`}
        aria-label={`${label} hex value`}
        value={value}
        onChange={(e) => onChange(name, e.target.value)}
        maxLength={7}
      />
    </div>
  </div>
);

// Checked in the browser only; the server renders it as valid.
function selectorIsValid(value) {
  const selector = String(value || "").trim();
  if (!selector || typeof document === "undefined") return true;
  try { document.createDocumentFragment().querySelector(selector); return true; } catch { return false; }
}

const TextField = ({ label, name, value, onChange, type = "text" }) => (
  <div className="premium-field-wrapper">
    <label className="premium-label" htmlFor={name}>
      {label}
    </label>
    <input
      type={type}
      id={name}
      name={name}
      className="premium-text-input"
      value={value}
      onChange={(e) => onChange(name, e.target.value)}
    />
  </div>
);

const SelectField = ({ label, name, value, options, onChange }) => (
  <div className="premium-field-wrapper">
    <label className="premium-label" htmlFor={name}>
      {label}
    </label>
    <div className="premium-select-wrapper">
      <select
        id={name}
        name={name}
        className="premium-select"
        value={value}
        onChange={(e) => onChange(name, e.target.value)}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  </div>
);

const SegmentedControlField = ({ label, name, value, options, onChange }) => (
  <div className="premium-field-wrapper">
    <span className="premium-label" id={`${name}-label`}>
      {label}
    </span>
    <div
      className="segmented-control"
      role="group"
      aria-labelledby={`${name}-label`}
    >
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          className={`segmented-button ${value === opt.value ? "active" : ""}`}
          onClick={() => onChange(name, opt.value)}
        >
          {opt.label}
        </button>
      ))}
    </div>
    <input type="hidden" name={name} value={value} />
  </div>
);

const SliderField = ({ label, name, min, max, value, onChange }) => (
  <div className="premium-field-wrapper">
    <label className="premium-label" htmlFor={name}>
      {label}
    </label>
    <div className="slider-row">
      <input
        type="range"
        id={name}
        name={name}
        min={min}
        max={max}
        className="premium-range-slider"
        value={value}
        onChange={(e) => onChange(name, parseInt(e.target.value, 10))}
      />
      <span className="slider-value-display">{value}px</span>
    </div>
  </div>
);

const SwitchField = ({ label, description, name, checked, onChange }) => (
  <div className="premium-field-wrapper">
    <div className="switch-row-container">
      <label className="ios-toggle-switch" aria-label={label}>
        <input
          type="checkbox"
          id={name}
          name={name}
          aria-label={label}
          checked={checked}
          onChange={(e) => onChange(name, e.target.checked)}
        />
        <span className="ios-toggle-slider"></span>
      </label>
      <div className="switch-label-meta">
        <span className="premium-label" style={{ margin: 0 }}>
          {label}
        </span>
        {description && (
          <span className="premium-field-desc">{description}</span>
        )}
      </div>
    </div>
  </div>
);

const TagsField = ({ label, name, value, onChange }) => {
  const [inputValue, setInputValue] = useState("");

  let tags = [];
  try {
    tags =
      value && value.startsWith("[")
        ? JSON.parse(value)
        : value
          ? value.split(",").filter(Boolean)
          : [];
  } catch (e) {
    tags = [];
  }

  const handleAddTag = () => {
    const newTag = inputValue.trim();
    if (newTag && !tags.includes(newTag)) {
      const newTags = [...tags, newTag];
      onChange(name, JSON.stringify(newTags));
    }
    setInputValue("");
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      handleAddTag();
    }
  };

  const removeTag = (tagToRemove) => {
    const newTags = tags.filter((tag) => tag !== tagToRemove);
    onChange(name, JSON.stringify(newTags));
  };

  return (
    <div className="premium-field-wrapper">
      <label className="premium-label" htmlFor={name}>
        {label}
      </label>
      <div className="tags-input-container">
        <input
          type="text"
          id={name}
          className="premium-text-input tags-input"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type tag and press Enter"
        />
        <button
          type="button"
          className="add-tag-pill-btn"
          onClick={handleAddTag}
          disabled={!inputValue.trim()}
        >
          Add
        </button>
      </div>

      <input type="hidden" name={name} value={value} />

      <div className="tags-pills-list">
        {tags.map((tag) => (
          <span key={tag} className="tag-badge-pill">
            {tag}
            <button
              type="button"
              className="remove-tag-btn"
              onClick={() => removeTag(tag)}
            >
              ✕
            </button>
          </span>
        ))}
        {tags.length === 0 && (
          <span className="no-tags-notice">
            No authorized tags defined. Anyone can add to cart.
          </span>
        )}
      </div>
    </div>
  );
};

/* Unified Luxury Design CSS */

const PremiumStyles = () => (
  <style
    dangerouslySetInnerHTML={{
      __html: `
        /* Override Shopify Polaris default width limits for Visual Customizer */
        s-page,
        .Polaris-Page,
        .Polaris-Page-Content,
        .Polaris-Layout,
        .Polaris-Layout__Section,
        div[class*="Polaris-Page"],
        div[class*="Polaris-Layout"] {
          max-width: 100% !important;
          width: 100% !important;
          padding: 0 16px !important;
        }

        :root {
          --luxury-primary: #1e1b4b;
          --luxury-accent: #4f46e5;
          --luxury-accent-light: rgba(79, 70, 229, 0.06);
          --luxury-bg: #f8fafc;
          --luxury-text: #1e293b;
          --luxury-muted: #64748b;
          --luxury-border: rgba(226, 232, 240, 0.8);
          --luxury-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
          --luxury-shadow-hover: 0 2px 6px rgba(15, 23, 42, 0.06);
          --luxury-font-display: 'Jost', sans-serif;
          --luxury-font-sans: 'Jost', sans-serif;
        }

        /* Layout Reset & Banner */
        .customizer-main-wrap,
        .customization-layout,
        .customization-layout * {
          box-sizing: border-box;
        }
        .customizer-main-wrap {
          display: flex;
          flex-direction: column;
          gap: 16px;
          width: 100% !important;
          max-width: 100% !important;
        }
        .customization-layout {
          display: grid;
          grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
          gap: 20px;
          align-items: start;
          font-family: var(--luxury-font-sans);
          color: var(--luxury-text);
          background-color: var(--luxury-bg);
          padding: 14px;
          border-radius: 8px;
          max-width: 100% !important;
          width: 100% !important;
          margin: 0 auto;
        }
        @media (max-width: 1024px) {
          .customization-layout {
            grid-template-columns: 1fr;
          }
        }

    .customizer-header-banner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: linear-gradient(135deg, #1e1b4b 0%, #4f46e5 50%, #8b5cf6 100%);
      padding: 32px 40px;
      border-radius: 20px;
      margin-bottom: 32px;
      color: #ffffff;
      box-shadow: 0 10px 30px rgba(79, 70, 229, 0.15);
    }
    @media (max-width: 768px) {
      .customizer-header-banner {
        flex-direction: column;
        align-items: flex-start;
        gap: 20px;
        padding: 24px;
      }
    }
    .luxury-banner-btn {
      background: transparent;
      color: #ffffff;
      border: 1px solid var(--luxury-accent);
      padding: 10px 22px;
      font-family: var(--luxury-font-sans);
      font-size: 13px;
      font-weight: 500;
      border-radius: 30px;
      cursor: pointer;
      transition: all 0.25s ease;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      position: relative;
      overflow: hidden;
    }
    .luxury-banner-btn::before {
      content: '';
      position: absolute;
      top: 0;
      left: -100%;
      width: 100%;
      height: 100%;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(255, 255, 255, 0.25),
        transparent
      );
      transition: 0.5s;
    }
    .luxury-banner-btn:hover::before {
      left: 100%;
      transition: 0.7s;
    }
    .luxury-banner-btn:hover {
      background: #25225e;
      color: #ffffff;
      border-color: #25225e;
      transform: translateY(-2px) scale(1.02);
      box-shadow: 0 4px 10px rgba(30, 27, 75, 0.12);
    }
    .luxury-title {
      font-family: var(--luxury-font-display);
      font-size: 32px;
      font-weight: 500;
      letter-spacing: 0.02em;
      margin: 0 0 8px 0;
      color: #ffffff;
    }
    .luxury-subtitle {
      font-size: 15px;
      color: #e2e8f0;
      max-width: 600px;
      margin: 0;
      line-height: 1.5;
    }

    /* Onboarding Card styling */
    .setup-onboarding-card {
      background: #ffffff !important;
      border: 1px solid rgba(79, 70, 229, 0.15) !important;
      border-radius: 16px !important;
      padding: 10px 20px !important;

    }
    .setup-grid-cols {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 24px;
    }
    @media (max-width: 768px) {
      .setup-grid-cols {
        grid-template-columns: 1fr;
        gap: 32px;
      }
    }
    .setup-col {
      position: relative;
      padding-left: 40px;
      padding-right: 16px;
    }
    .setup-col:first-child {
      border-right: 1px solid var(--luxury-border);
    }
    @media (max-width: 768px) {
      .setup-col:first-child {
        border-right: none;
        border-bottom: 1px solid var(--luxury-border);
        padding-bottom: 32px;
        margin-bottom: 8px;
      }
      .setup-col {
        padding-right: 0;
      }
    }
    .setup-col .step-badge {
      position: absolute;
      left: 0;
      top: 0;
      font-family: var(--luxury-font-display);
      font-size: 28px;
      font-weight: 600;
      color: var(--luxury-accent);
      line-height: 1;
    }
    .setup-col .step-heading {
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 8px 0;
      color: var(--luxury-primary);
    }
    .setup-col .step-desc {
      font-size: 14px;
      color: var(--luxury-muted);
      margin: 0 0 18px 0;
      line-height: 1.5;
    }
    .setup-col .step-bullets {
      margin-top: 18px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
      color: #4a5568;
      border-top: 1px solid var(--luxury-border);
      padding-top: 12px;
    }
    .setup-btn-wrapper {
      margin-bottom: 8px;
    }
    .luxury-setup-btn {
      background: var(--luxury-primary);
      color: #ffffff;
      border: 1px solid rgba(255, 255, 255, 0.1);
      padding: 10px 24px;
      font-family: var(--luxury-font-sans);
      font-size: 13px;
      font-weight: 500;
      border-radius: 30px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      box-shadow: 0 2px 6px rgba(0,0,0,0.05);
      position: relative;
      overflow: hidden;
    }
    .luxury-setup-btn::before {
      content: '';
      position: absolute;
      top: 0;
      left: -100%;
      width: 100%;
      height: 100%;
      background: linear-gradient(
        90deg,
        transparent,
        rgba(255, 255, 255, 0.25),
        transparent
      );
      transition: 0.5s;
    }
    .luxury-setup-btn:hover::before {
      left: 100%;
      transition: 0.7s;
    }
    .luxury-setup-btn:hover {
      background: #25225e;
      color: #ffffff;
      border-color: #25225e;
      transform: translateY(-2px) scale(1.02);
      box-shadow: 0 4px 10px rgba(30, 27, 75, 0.12);
    }
    .luxury-setup-btn:active {
      transform: translateY(0);
    }
    .setup-alternative-note {
      font-size: 13px;
      color: var(--luxury-muted);
      background: #f8fafc;
      padding: 14px 20px;
      border-radius: 10px;
      border: 1px dashed var(--luxury-border);
      line-height: 1.5;
    }

    /* Tab Controls */
    .custom-tabs-container {
      display: flex;
      background: #f1f2f7;
      padding: 4px;
      border-radius: 12px;
      gap: 4px;
      margin-bottom: 20px;
      overflow-x: auto;
      border: 0;
    }
    .tab-button {
      flex: 1;
      padding: 10px 14px;
      font-size: 14px;
      font-weight: 500;
      color: var(--luxury-muted);
      background: transparent;
      border: none;
      cursor: pointer;
      border-radius: 6px;
      transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      white-space: nowrap;
    }
    .tab-button:hover {
      color: var(--luxury-primary);
      background: rgba(255, 255, 255, 0.4);
    }
    .tab-button { gap: 8px; border-radius: 9px; font-size: 13.5px; }
    .tab-button svg { transition: transform 0.2s ease; }
    .tab-button:hover svg { transform: rotate(-6deg); }
    .tab-button.active {
      background: #ffffff;
      color: var(--luxury-accent);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06), 0 1px 6px rgba(15, 23, 42, 0.04);
      font-weight: 500;
    }

    /* Cards & Components */
    .premium-card {
      background: #ffffff !important;
      border: 1px solid var(--luxury-border) !important;
      border-radius: 8px !important;
      padding: 12px !important;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
    }
    .premium-card:hover {
      border-color: rgba(79, 70, 229, 0.25) !important;
    }
    /* Inside a section the section is the card: no second border around the fields. */
    .premium-card.form-group-card,
    .premium-card.form-group-card:hover {
      border: 0 !important;
      padding: 4px 0 0 !important;
      background: transparent !important;
    }

    .form-group-title {
      font-family: var(--luxury-font-display);
      font-size: 17px;
      color: var(--luxury-primary);
      margin: 0 0 18px 0;
      border-bottom: 1px solid #f0f2f7;
      padding-bottom: 12px;
      font-weight: 500;
    }
    .sub-group-title::before {
      content: "";
      display: inline-block;
      width: 4px;
      height: 15px;
      margin-right: 10px;
      vertical-align: -2px;
      border-radius: 2px;
      background: linear-gradient(180deg, #818cf8, #c084fc);
    }
    .sub-group-title {
      font-family: var(--luxury-font-sans);
      font-size: 15px;
      text-transform: none;
      letter-spacing: 0.005em;
      color: var(--luxury-primary);
      margin: 24px 0 14px 0;
      font-weight: 500;
    }

    /* Grid helpers */
    .grid-2-col {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 20px;
    }
    .grid-3-col {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 12px;
    }
    @media (max-width: 600px) {
      .grid-2-col, .grid-3-col {
        grid-template-columns: 1fr;
        gap: 12px;
      }
    }

    /* Form Fields */
    .premium-field-wrapper {
      margin-bottom: 22px;
    }
    .premium-label {
      font-size: 13.5px;
      font-weight: 500;
      text-transform: none;
      letter-spacing: 0.005em;
      color: #374151;
      margin-bottom: 8px;
      display: block;
    }
    .premium-text-input {
      padding: 12px 16px;
      border-radius: 10px;
      border: 1px solid var(--luxury-border);
      width: 100%;
      background: #ffffff;
      font-size: 14px;
      color: var(--luxury-primary);
      transition: all 0.25s ease;
      box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.01);
    }
    .premium-text-input:hover { border-color: #c7cbe0; }
    .premium-text-input:focus {
      outline: none;
      border-color: var(--luxury-accent);
      box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.15);
    }

    /* Color picker dropdown */
    .color-picker-container {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 6px 4px 4px;
      border: 1px solid #e8ebf2;
      border-radius: 999px;
      background: #ffffff;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .color-picker-container:hover { border-color: #c7cbe0; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); }
    .color-picker-container:focus-within { border-color: var(--luxury-accent); box-shadow: 0 0 0 3px rgba(79, 70, 229, 0.12); }
    .color-swatch-circle {
      width: 30px;
      height: 30px;
      border-radius: 50%;
      border: 1px solid rgba(0, 0, 0, 0.08);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
      cursor: pointer;
      position: relative;
      overflow: hidden;
      transition: transform 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.15);
      flex-shrink: 0;
    }
    .color-swatch-circle:hover {
      transform: rotate(-4deg) scale(1.04);
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
    }
    .color-swatch-circle input[type="color"] {
      position: absolute;
      top: -50%;
      left: -50%;
      width: 200%;
      height: 200%;
      opacity: 0;
      cursor: pointer;
    }
    .premium-hex-input {
      font-family: monospace;
      font-size: 10px;
      font-weight: 600;
      text-transform: uppercase;
      color: #333333;
      border: 0;
      padding: 6px 4px;
      border-radius: 6px;
      width: 72px;
      letter-spacing: 0.04em;
      text-align: center;
      background: #ffffff;
    }
    .premium-hex-input:focus {
      outline: none;
      border-color: var(--luxury-accent);
    }

    /* Select element */
    .premium-select-wrapper {
      position: relative;
      width: 100%;
    }
    .premium-select {
      padding: 12px 16px;
      border-radius: 10px;
      border: 1px solid var(--luxury-border);
      width: 100%;
      background: #ffffff;
      font-size: 14px;
      color: var(--luxury-primary);
      cursor: pointer;
      appearance: none;
      transition: all 0.25s ease;
    }
    .premium-select-wrapper:after {
      content: "▼";
      font-size: 10px;
      position: absolute;
      right: 16px;
      top: 50%;
      transform: translateY(-50%);
      color: var(--luxury-muted);
      pointer-events: none;
    }
    .premium-select:focus {
      outline: none;
      border-color: var(--luxury-accent);
    }

    /* Range slider styling */
    .slider-row {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .premium-range-slider {
      flex: 1;
      height: 4px;
      border-radius: 2px;
      background: #e2e8f0;
      outline: none;
      -webkit-appearance: none;
      cursor: pointer;
    }
    .premium-range-slider::-webkit-slider-thumb {
      -webkit-appearance: none;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: var(--luxury-primary);
      border: 2px solid #ffffff;
      box-shadow: 0 1px 4px rgba(0,0,0,0.08);
      transition: transform 0.15s ease;
    }
    .premium-range-slider::-webkit-slider-thumb:hover {
      transform: scale(1.2);
    }
    .slider-value-display {
      font-size: 13px;
      font-weight: 600;
      color: var(--luxury-primary);
      width: 48px;
      text-align: right;
    }

    /* Segmented Controls */
    .segmented-control {
      display: flex;
      background: #e2e8f0;
      padding: 4px;
      border-radius: 10px;
      gap: 2px;
      width: fit-content;
    }
    .segmented-button {
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 500;
      color: var(--luxury-muted);
      background: transparent;
      border: none;
      cursor: pointer;
      border-radius: 8px;
      transition: all 0.25s ease;
    }
    .segmented-button:hover {
      color: var(--luxury-primary);
    }
    .segmented-button.active {
      background: #ffffff;
      color: var(--luxury-primary);
      box-shadow: 0 2px 4px rgba(0,0,0,0.02);
      font-weight: 600;
    }

    /* iOS Toggle Switch */
    .switch-row-container {
      display: flex;
      align-items: center;
      gap: 16px;
    }
    .ios-toggle-switch {
      position: relative;
      display: inline-block;
      width: 52px;
      height: 28px;
      cursor: pointer;
      flex-shrink: 0;
    }
    .ios-toggle-switch input {
      opacity: 0;
      width: 0;
      height: 0;
    }
    .ios-toggle-slider {
      position: absolute;
      top: 0; left: 0; right: 0; bottom: 0;
      background-color: #e2e8f0;
      transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1);
      border-radius: 34px;
    }
    .ios-toggle-slider:before {
      position: absolute;
      content: "";
      height: 22px;
      width: 22px;
      left: 3px;
      bottom: 3px;
      background-color: #ffffff;
      transition: 0.35s cubic-bezier(0.4, 0, 0.2, 1);
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0,0,0,0.04);
    }
    .ios-toggle-switch input:checked + .ios-toggle-slider {
      background-color: var(--luxury-primary);
    }
    .ios-toggle-switch input:checked + .ios-toggle-slider:before {
      transform: translateX(24px);
    }
    .switch-label-meta {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .premium-field-desc {
      font-size: 13px;
      color: var(--luxury-muted);
    }

    /* Tag badges for Wholesaler setting */
    .tags-input-container {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
    }
    .tags-input {
      max-width: 220px;
    }
    .add-tag-pill-btn {
      padding: 10px 16px;
      background: var(--luxury-primary);
      color: white;
      border: none;
      border-radius: 8px;
      font-weight: 500;
      cursor: pointer;
      transition: opacity 0.2s;
    }
    .add-tag-pill-btn:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
    .tags-pills-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .tag-badge-pill {
      background: var(--luxury-accent-light);
      border: 1px solid rgba(79, 70, 229, 0.25);
      color: var(--luxury-primary);
      padding: 6px 12px;
      border-radius: 20px;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 13px;
      font-weight: 500;
    }
    .remove-tag-btn {
      background: none;
      border: none;
      color: var(--luxury-muted);
      cursor: pointer;
      padding: 0;
      font-size: 12px;
    }
    .remove-tag-btn:hover {
      color: #ff4d4d;
    }
    .no-tags-notice, .field-notes {
      font-size: 13px;
      color: var(--luxury-muted);
      font-style: italic;
    }
    .wholesale-settings-box {
      margin-top: 16px;
      padding: 16px;
      background: #f8fafc;
      border-radius: 8px;
      border-left: 3px solid var(--luxury-accent);
    }

    /* Setup step cards */
    .setup-guide-grid {
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .setup-step-card {
      position: relative;
      padding-left: 80px !important;
    }
    .step-badge {
      position: absolute;
      left: 24px;
      top: 28px;
      font-family: var(--luxury-font-display);
      font-size: 28px;
      font-weight: 600;
      color: var(--luxury-accent);
    }
    .step-heading {
      font-size: 16px;
      font-weight: 600;
      margin: 0 0 6px 0;
      color: var(--luxury-primary);
    }
    .step-desc {
      font-size: 14px;
      color: var(--luxury-muted);
      margin: 0 0 16px 0;
      line-height: 1.5;
    }
    .step-bullets {
      margin-top: 16px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 13px;
      color: #4a5568;
      border-top: 1px solid var(--luxury-border);
      padding-top: 12px;
    }
    .onboarding-notice {
      background: #f8fafc;
      padding: 20px;
      border-radius: 8px;
      border: 1px dashed var(--luxury-border);
    }
    .onboarding-notice h4 {
      margin: 0 0 8px 0;
      font-size: 14px;
      font-weight: 600;
      color: var(--luxury-primary);
    }
    .onboarding-notice p {
      margin: 0;
      font-size: 13px;
      color: var(--luxury-muted);
      line-height: 1.5;
    }

    /* Live Preview Section Styles */
    .preview-sidebar {
      position: sticky;
      top: 118px; /* below the 48px category tabs and the store-area cards */
      z-index: 10;
    }
    @media (max-width: 1024px) {
      .preview-sidebar {
        position: static !important;
        margin-top: 32px;
      }
    }
    .preview-sticky-container {
      background: #ffffff;
      border: 1px solid var(--luxury-border);
      border-radius: 8px;
      padding: 16px;
      box-shadow: var(--luxury-shadow);
    }
    .preview-header-meta {
      margin-bottom: 20px;
    }
    .badge-live-dot {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #f1f0ea;
      padding: 4px 10px;
      border-radius: 8px;
      margin-bottom: 8px;
    }
    .live-dot {
      width: 6px;
      height: 6px;
      background: #48bb78;
      border-radius: 50%;
      animation: pulse 1.8s infinite;
    }
    .live-text {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: var(--luxury-primary);
    }
    .preview-subtitle-text {
      font-size: 13px;
      color: var(--luxury-muted);
      margin: 0;
      line-height: 1.4;
    }

    /* Browser Mockup Frame */
    .preview-browser-frame {
      border: 1px solid var(--luxury-border);
      border-radius: 8px;
      overflow: hidden;
      background: #ffffff;
      box-shadow: none;
      position: relative;
    }
    .browser-top-bar {
      display: flex;
      align-items: center;
      background: #f7f6f2;
      padding: 10px 16px;
      border-bottom: 1px solid var(--luxury-border);
      gap: 12px;
    }
    .browser-circles {
      display: flex;
      gap: 6px;
    }
    .browser-circles .circle {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #e2e8f0;
    }
    .browser-address {
      flex: 1;
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.04);
      border-radius: 6px;
      font-size: 11px;
      color: var(--luxury-muted);
      text-align: center;
      padding: 4px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .browser-reload {
      color: var(--luxury-muted);
      font-size: 12px;
      cursor: pointer;
    }

    /* Browser navigation tabs */
    .browser-preview-tabs {
      display: flex;
      background: #fafaf9;
      border-bottom: 1px solid var(--luxury-border);
      padding: 2px;
    }
    .preview-tab-btn {
      flex: 1;
      padding: 10px 4px;
      font-size: 11px;
      font-weight: 600;
      color: var(--luxury-muted);
      background: transparent;
      border: none;
      cursor: pointer;
      transition: all 0.2s;
      border-radius: 4px;
    }
    .preview-tab-btn.active {
      background: #ffffff;
      color: var(--luxury-primary);
      box-shadow: 0 2px 5px rgba(0,0,0,0.02);
    }

    /* Mock Canvas */
    .mock-store-canvas {
      height: 380px;
      overflow-y: auto;
      background: #ffffff;
      position: relative;
      display: flex;
      flex-direction: column;
      scrollbar-width: none;
    }
    .mock-store-canvas::-webkit-scrollbar {
      display: none;
    }

    /* Canvas Header */
    .mock-header-nav {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 14px 20px;
      border-bottom: 1px solid var(--luxury-border);
      background: #ffffff;
      position: sticky;
      top: 0;
      z-index: 5;
    }
    .mock-brand-logo {
      font-family: var(--luxury-font-display);
      font-size: 13px;
      font-weight: 700;
      letter-spacing: 0.06em;
      white-space: nowrap;
    }
    .mock-nav-links {
      display: none; /* Hidden by default in sidebar browser mockup header to prevent wrapping */
    }
    .mock-nav-actions {
      white-space: nowrap;
      display: flex;
      align-items: center;
      gap: 14px;
      color: var(--luxury-primary);
    }
    .mock-nav-heart-wrapper {
      position: relative;
      cursor: pointer;
    }
    .mock-nav-badge-bubble {
      position: absolute;
      top: -5px;
      right: -7px;
      font-size: 9px;
      font-weight: bold;
      border-radius: 50%;
      min-width: 14px;
      height: 14px;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      transition: all 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }

    /* Content Area inside canvas */
    .preview-canvas-content {
      padding: 20px;
      flex: 1;
    }
    .mock-view-headline {
      font-family: var(--luxury-font-display);
      font-size: 16px;
      margin-bottom: 14px;
      text-align: center;
      color: var(--luxury-primary);
    }

    /* Grid Mockup */
    .mock-grid-layout {
      display: grid;
      grid-template-columns: 1fr 1fr;
      justify-content: center;
    }
    .mock-product-card {
      background: #ffffff;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .mock-card-img-container {
      position: relative;
      background: #f6f5f0;
      height: 120px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mock-product-emoji {
      font-size: 32px;
    }
    .mock-heart-overlay-btn {
      position: absolute;
      width: 28px;
      height: 28px;
      background: #ffffff;
      border: 1px solid rgba(0,0,0,0.04);
      border-radius: 50%;
      box-shadow: 0 1px 3px rgba(0,0,0,0.03);
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      padding: 0;
    }
    .mock-heart-overlay-btn:hover {
      transform: scale(1.1);
    }
    .mock-heart-overlay-btn.bg-shadow,
    .mock-heart-overlay-btn.bg-none {
      background: transparent;
      border-color: transparent;
      box-shadow: none;
    }
    .heart-bg-art {
      display: flex;
      align-items: flex-start;
      justify-content: flex-end;
      width: 56px;
      height: 40px;
      padding: 5px;
      border-radius: 6px;
      background: linear-gradient(135deg, #3a3a3a, #111);
      box-sizing: border-box;
    }
    .heart-bg-dot {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 22px;
      height: 22px;
      border-radius: 50%;
    }
    .heart-bg-art.bg-circle .heart-bg-dot {
      background: rgba(255,255,255,0.92);
      box-shadow: 0 1px 3px rgba(0,0,0,0.18);
    }
    .heart-bg-art.bg-shadow svg,
    .mock-heart-overlay-btn.bg-shadow svg {
      filter: drop-shadow(0 0 1px rgba(255,255,255,0.95)) drop-shadow(0 0 3px rgba(255,255,255,0.7));
    }
    .mock-heart-overlay-btn.top-right { top: 8px; right: 8px; }
    .mock-heart-overlay-btn.top-left { top: 8px; left: 8px; }
    .mock-heart-overlay-btn.bottom-right { bottom: 8px; right: 8px; }
    .mock-heart-overlay-btn.bottom-left { bottom: 8px; left: 8px; }
    
    .mock-card-info {
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .mock-item-name {
      font-size: 12px;
      font-weight: 500;
      color: var(--luxury-primary);
    }
    .mock-item-price {
      font-size: 11px;
      color: var(--luxury-muted);
    }

    /* PDP Mockup */
    .mock-pdp-cols {
      display: grid;
      grid-template-columns: 1fr 1.2fr;
      gap: 16px;
    }
    .mock-pdp-img-col {
      position: relative;
      background: #f6f5f0;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      height: 160px;
    }
    .mock-pdp-meta-col {
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .mock-pdp-vendor {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--luxury-muted);
      margin-bottom: 4px;
    }
    .mock-pdp-title {
      font-family: var(--luxury-font-display);
      font-size: 18px;
      font-weight: 500;
      margin: 0 0 6px 0;
      color: var(--luxury-primary);
    }
    .mock-pdp-price {
      font-size: 14px;
      font-weight: 600;
      color: var(--luxury-primary);
      margin-bottom: 12px;
    }
    .mock-pdp-sizes {
      display: flex;
      gap: 6px;
      margin-bottom: 16px;
    }
    .mock-pdp-sizes .size-badge {
      width: 24px;
      height: 24px;
      border: 1px solid var(--luxury-border);
      border-radius: 50%;
      font-size: 9px;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      color: var(--luxury-muted);
    }
    .mock-pdp-sizes .size-badge.active {
      border-color: var(--luxury-primary);
      color: var(--luxury-primary);
      font-weight: bold;
    }
    .mock-pdp-actions {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .mock-pdp-atc-btn {
      width: 100%;
      padding: 10px;
      background: transparent;
      border: 1px solid var(--luxury-primary);
      color: var(--luxury-primary);
      border-radius: 6px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 600;
      cursor: pointer;
    }
    .mock-pdp-wish-btn {
      width: 100%;
      padding: 10px;
      border: none;
      border-radius: 6px;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      font-weight: 600;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 1px 3px rgba(0,0,0,0.02);
      transition: opacity 0.2s;
    }
    .mock-pdp-wish-btn:hover {
      opacity: 0.9;
    }
    .mock-pdp-wish-btn { gap: 8px; }
    .mock-pdp-wish-btn.is-plain { width: auto; align-self: flex-start; padding: 6px 0; box-shadow: none; }
    .mock-pdp-wish-btn.is-icon { width: 42px; flex: 0 0 42px; padding: 10px 0; }
    .mock-pdp-actions.is-row { flex-direction: row; align-items: stretch; }
    .mock-pdp-actions.is-row .mock-pdp-atc-btn { flex: 1; width: auto; }
    .mock-pdp-actions.is-row .mock-pdp-wish-btn:not(.is-icon) { width: auto; flex: 0 0 auto; padding: 10px 12px; }
    .mock-pdp-count { opacity: 0.8; font-weight: 500; }

    .mock-pdp-image-heart {
      position: absolute; top: 8px; right: 8px; display: flex; align-items: center; justify-content: center;
      width: 32px; height: 32px; padding: 0; border: 0; border-radius: 50%; background: #ffffff; cursor: pointer;
      box-shadow: 0 1px 4px rgba(0, 0, 0, 0.12); transition: transform 0.15s ease;
    }
    .mock-pdp-image-heart:hover { transform: rotate(-4deg); }
    .mock-pdp-image-heart.is-image_tl { right: auto; left: 8px; }
    .mock-pdp-image-heart.is-image_br { top: auto; bottom: 8px; }
    .mock-pdp-image-heart.is-image_bl { top: auto; bottom: 8px; right: auto; left: 8px; }
    .corner-art { position: relative; display: block; width: 52px; height: 40px; border-radius: 5px; background: #dbe1ea; }
    .corner-heart { position: absolute; top: 4px; right: 4px; display: flex; width: 14px; height: 14px; align-items: center; justify-content: center; border-radius: 50%; background: #ffffff; }
    .corner-heart.is-image_tl { right: auto; left: 4px; }
    .corner-heart.is-image_br { top: auto; bottom: 4px; }
    .corner-heart.is-image_bl { top: auto; bottom: 4px; right: auto; left: 4px; }
    .choice-cards.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .choice-upload-art { color: var(--luxury-muted); }
    .icon-upload-panel { margin: -8px 0 22px; padding: 14px; border: 1px dashed #c7cbe0; border-radius: 12px; background: #fafbfe; }
    .icon-upload-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-bottom: 10px; }
    @media (max-width: 600px) { .icon-upload-grid { grid-template-columns: 1fr; } }
    .icon-upload { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
    .icon-upload.is-disabled { opacity: 0.55; }
    .icon-upload-row { display: flex; align-items: center; gap: 12px; }
    .icon-upload-preview {
      display: flex; flex: none; align-items: center; justify-content: center; width: 52px; height: 52px;
      border: 1px solid #e8ebf2; border-radius: 10px; color: var(--luxury-muted);
      background: repeating-conic-gradient(#f1f3f8 0% 25%, #ffffff 0% 50%) 50% / 12px 12px;
    }
    .icon-upload-preview img { display: block; width: 32px; height: 32px; object-fit: contain; }
    .icon-upload-actions { display: flex; align-items: center; gap: 8px; }
    .icon-upload-btn { padding: 7px 14px; border: 1px solid #d9dce6; border-radius: 9px; background: #ffffff; color: var(--luxury-primary); font: inherit; font-size: 13px; font-weight: 500; cursor: pointer; }
    .icon-upload-btn:hover:not(:disabled) { border-color: var(--luxury-accent); color: var(--luxury-accent); }
    .icon-upload-btn:disabled { cursor: not-allowed; }
    .icon-upload-remove { padding: 7px 8px; border: 0; background: none; color: #b91c1c; font: inherit; font-size: 13px; cursor: pointer; }
    .icon-upload-error { font-size: 12.5px; color: #b91c1c; }
    .place-art { display: flex; gap: 6px; width: 86px; height: 40px; }
    .place-photo { position: relative; flex: 0 0 36px; border-radius: 4px; background: #dbe1ea; }
    .place-heart { position: absolute; top: 3px; right: 3px; display: flex; width: 13px; height: 13px; align-items: center; justify-content: center; border-radius: 50%; background: #ffffff; }
    .place-lines { flex: 1; display: flex; flex-direction: column; justify-content: center; gap: 3px; }
    .place-lines i { display: block; height: 4px; border-radius: 2px; background: #e2e8f0; }
    .place-lines i + i { width: 60%; }
    .place-lines .pos-cart, .place-lines .pos-wish { flex: none; height: 7px; }

    /* Picture cards for the product page button design */
    .choice-field { margin-bottom: 22px; }
    .choice-hint { display: block; margin: -2px 0 10px; }
    .choice-cards { display: grid; gap: 10px; }
    .choice-cards.cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
    .choice-cards.cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
    @media (max-width: 720px) { .choice-cards.cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .choice-card {
      position: relative; display: flex; flex-direction: column; align-items: stretch; gap: 8px;
      padding: 10px 10px 9px; border: 1px solid var(--luxury-border); border-radius: 12px;
      background: #ffffff; cursor: pointer; text-align: center; font: inherit;
      transition: border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease;
    }
    .choice-card:hover { border-color: #c7d2fe; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.04); transform: translateY(-1px) rotate(-0.3deg); }
    .choice-card:focus-visible { outline: 2px solid var(--luxury-accent); outline-offset: 2px; }
    .choice-card.is-active { border-color: var(--luxury-accent); box-shadow: 0 0 0 3px var(--luxury-accent-light); }
    .choice-check {
      position: absolute; top: 7px; right: 7px; width: 18px; height: 18px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      background: var(--luxury-accent); color: #ffffff; opacity: 0; transform: scale(0.6);
      transition: opacity 0.15s ease, transform 0.15s ease;
    }
    .choice-card.is-active .choice-check { opacity: 1; transform: scale(1); }
    .choice-art {
      height: 58px; border-radius: 8px; background: var(--luxury-bg);
      display: flex; align-items: center; justify-content: center; padding: 8px; overflow: hidden;
    }
    .choice-label { font-size: 12.5px; font-weight: 500; color: var(--luxury-text); line-height: 1.25; }
    .choice-card.is-active .choice-label { color: var(--luxury-accent); font-weight: 600; }
    .choice-icon-art { display: flex; transition: transform 0.2s ease; }
    .choice-card:hover .choice-icon-art { transform: rotate(-6deg); }
    .choice-tip { margin: -10px 0 18px; padding: 8px 10px; border-radius: 8px; background: var(--luxury-accent-light); font-size: 12.5px; color: var(--luxury-text); }
    .choice-tip-link { border: 0; background: none; padding: 0; font: inherit; font-weight: 600; color: var(--luxury-accent); cursor: pointer; text-decoration: underline; }

    .pos-art { display: flex; flex-direction: column; gap: 4px; width: 76px; }
    .pos-art.is-row { flex-direction: row; }
    .pos-cart { display: block; height: 12px; flex: 1; border-radius: 3px; background: #cbd5e1; }
    .pos-wish { display: block; height: 12px; border-radius: 3px; }
    .pos-wish.is-square { width: 14px; flex: 0 0 14px; }

    .btn-art {
      display: inline-flex; align-items: center; justify-content: center; gap: 5px;
      min-height: 26px; padding: 0 9px; border: 1px solid transparent; border-radius: 5px;
      font-size: 9.5px; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase;
      white-space: nowrap; max-width: 100%;
    }
    .btn-art.is-icon { width: 30px; padding: 0; }
    .btn-art.is-plain { padding: 0 2px; }
    .btn-art.is-wide { width: 100%; min-height: 34px; font-size: 11px; }
    .btn-art-text { overflow: hidden; text-overflow: ellipsis; }
    .btn-art-count { opacity: 0.8; }

    .count-card { padding: 14px; border: 1px solid var(--luxury-border); border-radius: 12px; background: #ffffff; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
    .count-card.is-on { border-color: #c7d2fe; box-shadow: 0 0 0 3px var(--luxury-accent-light); }
    .count-card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; }
    .count-card-sample { margin-top: 12px; padding: 12px; border-radius: 8px; background: var(--luxury-bg); opacity: 0.55; transition: opacity 0.2s ease; }
    .count-card.is-on .count-card-sample { opacity: 1; }
    .count-card-min { margin-top: 14px; }
    .count-chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 8px 0 6px; }
    .count-chip { padding: 6px 12px; border: 1px solid var(--luxury-border); border-radius: 999px; background: #ffffff; font: inherit; font-size: 12.5px; color: var(--luxury-text); cursor: pointer; transition: all 0.15s ease; }
    .count-chip:hover { border-color: #c7d2fe; }
    .count-chip.is-active { border-color: var(--luxury-accent); background: var(--luxury-accent); color: #ffffff; }

    /* Wishlist Page Mockup */
    .mock-wishlist-page-wrapper {
      position: relative;
      min-height: 220px;
    }
    .mock-wishlist-page-title {
      font-family: var(--luxury-font-display);
      font-size: 20px;
      font-weight: 500;
      margin: 0 0 18px 0;
    }
    .mock-wishlist-empty-state {
      text-align: center;
      padding: 24px 0;
    }
    .mock-empty-text {
      font-size: 13px;
      margin-bottom: 14px;
    }
    .mock-empty-cta {
      padding: 8px 20px;
      border-radius: 6px;
      border: none;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }

    .mock-wishlist-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .mock-wishlist-card {
      border: 1px solid var(--luxury-border);
      border-radius: 8px;
      padding: 8px;
      position: relative;
      display: flex;
      flex-direction: column;
      background: #ffffff;
    }
    .mock-wishlist-remove {
      position: absolute;
      top: 6px;
      right: 6px;
      background: none;
      border: none;
      font-size: 10px;
      cursor: pointer;
      padding: 4px;
      line-height: 1;
      z-index: 2;
    }
    .mock-wishlist-remove.bg-circle {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      padding: 0;
      border-radius: 50%;
      background: rgba(255,255,255,0.92);
      box-shadow: 0 1px 3px rgba(0,0,0,0.15);
    }
    .mock-wishlist-remove.bg-shadow {
      text-shadow: 0 0 2px #fff, 0 0 4px rgba(255,255,255,0.8);
    }
    .mock-wishlist-img-box {
      background: #f6f5f0;
      height: 80px;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .mock-wishlist-emoji {
      font-size: 24px;
    }
    .mock-wishlist-details {
      margin-top: 8px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .mock-wishlist-name {
      font-size: 11px;
      font-weight: 600;
    }
    .mock-wishlist-price {
      font-size: 10px;
      color: var(--luxury-muted);
      margin-bottom: 6px;
    }
    .mock-wishlist-atc {
      padding: 6px;
      border: none;
      border-radius: 4px;
      font-size: 10px;
      font-weight: 600;
      cursor: pointer;
      text-align: center;
      width: 100%;
    }

    /* Simulation Control Row & Interactive Toasts */
    .simulation-control-row {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 16px;
      flex-wrap: wrap;
    }
    .sim-helper-text {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--luxury-muted);
    }
    .sim-action-btn {
      padding: 6px 12px;
      font-size: 10px;
      background: #ffffff;
      border: 1px solid var(--luxury-border);
      border-radius: 6px;
      cursor: pointer;
      color: var(--luxury-primary);
      transition: all 0.2s;
    }
    .sim-action-btn:hover {
      background: #f1f0ea;
      border-color: var(--luxury-accent);
    }

    .preview-toast-widget {
      position: absolute;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%) translateY(40px);
      opacity: 0;
      padding: 8px 16px;
      border-radius: 8px;
      box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
      font-size: 11px;
      font-weight: 600;
      display: flex;
      align-items: center;
      width: max-content;
      max-width: 80%;
      border: 1px solid rgba(0,0,0,0.04);
      transition: all 0.35s cubic-bezier(0.175, 0.885, 0.32, 1.275);
      z-index: 100;
      pointer-events: none;
    }
    .preview-toast-widget.active {
      transform: translateX(-50%) translateY(0);
      opacity: 1;
    }

    /* Bottom actions saving row */
    /* Sticky publish bar: always reachable, says whether there is anything to publish. */
    .bottom-actions-row {
      position: sticky;
      bottom: 12px;
      z-index: 20;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-top: 20px;
      padding: 10px 10px 10px 16px;
      border: 1px solid #e8ebf2;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.92);
      -webkit-backdrop-filter: blur(8px);
      backdrop-filter: blur(8px);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(15, 23, 42, 0.06);
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .bottom-actions-row.is-dirty { border-color: #fcd9a8; box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px rgba(217, 119, 6, 0.1); }
    .publish-status { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--luxury-muted); }
    .publish-dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; box-shadow: 0 0 0 3px rgba(34, 197, 94, 0.15); }
    .is-dirty .publish-status { color: #92400e; font-weight: 500; }
    .is-dirty .publish-dot { background: #f59e0b; box-shadow: 0 0 0 3px rgba(245, 158, 11, 0.18); animation: publishPulse 1.6s ease-in-out infinite; }
    @keyframes publishPulse { 50% { box-shadow: 0 0 0 6px rgba(245, 158, 11, 0); } }
    .publish-actions { display: inline-flex; align-items: center; gap: 8px; }
    .publish-link, .publish-secondary, .publish-primary {
      font: inherit; font-size: 13.5px; font-weight: 500; cursor: pointer; border-radius: 10px;
      transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
    }
    .publish-link { padding: 8px 10px; border: 0; background: none; color: var(--luxury-muted); }
    .publish-link:hover { color: var(--luxury-primary); background: #f4f5f9; }
    .publish-secondary { padding: 8px 14px; border: 1px solid #e2e5ee; background: #ffffff; color: var(--luxury-primary); }
    .publish-secondary:hover { border-color: #c7cbe0; }
    .publish-primary {
      padding: 9px 18px; border: 0; color: #ffffff;
      background: linear-gradient(135deg, #312e81, #4f46e5);
      box-shadow: 0 1px 2px rgba(49, 46, 129, 0.2), 0 4px 12px rgba(79, 70, 229, 0.25);
    }
    .publish-primary:hover { transform: translateY(-1px); box-shadow: 0 1px 2px rgba(49, 46, 129, 0.2), 0 4px 12px rgba(79, 70, 229, 0.25); }
    .publish-primary:active { transform: none; }
    .publish-primary:disabled { opacity: 0.6; cursor: progress; transform: none; }
    .publish-link:focus-visible, .publish-secondary:focus-visible, .publish-primary:focus-visible { outline: 2px solid var(--luxury-accent); outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { .is-dirty .publish-dot { animation: none; } }

    /* Animations */
    .animate-fade-in {
      animation: fadeIn 0.4s ease;
    }
    @keyframes fadeIn {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(72, 187, 120, 0.4); }
      70% { box-shadow: 0 0 0 6px rgba(72, 187, 120, 0); }
      100% { box-shadow: 0 0 0 0 rgba(72, 187, 120, 0); }
    }
  `,
    }}
  />
);
const fieldProps = {
  label: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  onChange: PropTypes.func.isRequired,
};
PremiumIcon.propTypes = {
  name: PropTypes.string,
  size: PropTypes.number,
  style: PropTypes.object,
};
ColorField.propTypes = fieldProps;
TextField.propTypes = { ...fieldProps, type: PropTypes.string };
const optionProps = PropTypes.arrayOf(
  PropTypes.shape({
    label: PropTypes.string.isRequired,
    value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  }),
).isRequired;
SelectField.propTypes = { ...fieldProps, options: optionProps };
SegmentedControlField.propTypes = { ...fieldProps, options: optionProps };
SliderField.propTypes = {
  ...fieldProps,
  min: PropTypes.number,
  max: PropTypes.number,
};
SwitchField.propTypes = {
  label: PropTypes.string.isRequired,
  description: PropTypes.string,
  name: PropTypes.string.isRequired,
  checked: PropTypes.bool,
  onChange: PropTypes.func.isRequired,
};
TagsField.propTypes = fieldProps;
