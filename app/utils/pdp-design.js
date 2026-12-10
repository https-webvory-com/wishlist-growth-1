// Product page wishlist button design (Appearance -> Product page). Shared by the admin
// form, its preview and the save-count API. The storefront snippet
// (extensions/theme-extension/snippets/wishlistIconInProducts.liquid) reads the same
// values from /apps/wishlist/customization.
export const WISHLIST_ICONS = [
  { value: "heart", label: "Heart" },
  { value: "star", label: "Star" },
  { value: "bookmark", label: "Bookmark" },
  // The merchant's own uploaded images (customIconEmpty / customIconFilled).
  { value: "custom", label: "Your own" },
];
// Uploaded icons are kept small: they travel with the store settings on every page.
export const CUSTOM_ICON_MAX_BYTES = 30 * 1024;
const CUSTOM_ICON_MAX_CHARS = Math.ceil(CUSTOM_ICON_MAX_BYTES / 3) * 4 + 40;
const CUSTOM_ICON_PATTERN = /^data:image\/(png|webp|svg\+xml);base64,[A-Za-z0-9+/]+={0,2}$/;
// Markup that has no place in an icon. Icons are shown with <img>, where scripts do not
// run anyway; refusing them keeps stored data clean.
const UNSAFE_SVG = /<script|<foreignObject|<iframe|<embed|<object|javascript:|\son[a-z]+\s*=|<!ENTITY/i;

// atob exists in browsers and in Node 16+ (the server runs Node 20+).
const decodeBase64 = (value) => {
  try {
    return atob(value);
  } catch {
    return null;
  }
};

// A valid uploaded icon as a data URL, or "" for anything else.
export function cleanCustomIcon(value) {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text || text.length > CUSTOM_ICON_MAX_CHARS) return "";
  const match = CUSTOM_ICON_PATTERN.exec(text);
  if (!match) return "";
  if (match[1] === "svg+xml") {
    const svg = decodeBase64(text.slice(text.indexOf(",") + 1));
    if (!svg || !/<svg[\s>]/i.test(svg) || UNSAFE_SVG.test(svg)) return "";
  }
  return text;
}
export const PDP_BUTTON_TYPES = [
  { value: "icon_text", label: "Icon and text" },
  { value: "text", label: "Only text" },
  { value: "icon", label: "Only icon" },
];
export const PDP_BUTTON_STYLES = [
  { value: "solid", label: "Solid" },
  { value: "outline", label: "Outline" },
  { value: "plain", label: "Plain" },
];
export const PDP_BUTTON_POSITIONS = [
  { value: "below", label: "Below cart button" },
  { value: "above", label: "Above cart button" },
  { value: "left", label: "Left of cart button" },
  { value: "right", label: "Right of cart button" },
  // A round icon button on the main product image; "image" is the top right corner.
  { value: "image", label: "On image, top right" },
  { value: "image_tl", label: "On image, top left" },
  { value: "image_br", label: "On image, bottom right" },
  { value: "image_bl", label: "On image, bottom left" },
];
export const isImagePosition = (value) => String(value || "").startsWith("image");
// Positions next to the theme's add to cart button.
export const PDP_CART_POSITIONS = PDP_BUTTON_POSITIONS.filter(option => !isImagePosition(option.value));
// Corners of the product photo (the "On product image" placement).
export const PDP_IMAGE_CORNERS = [
  { value: "image", label: "Top right" },
  { value: "image_tl", label: "Top left" },
  { value: "image_br", label: "Bottom right" },
  { value: "image_bl", label: "Bottom left" },
];
// The saved-by count shows only from this many shoppers, so a new product never shows "(1)".
export const SAVE_COUNT_MINIMUMS = [1, 3, 5, 10, 25];

// Outline 24x24 paths, drawn with stroke (filled when saved).
export const ICON_PATHS = {
  heart: "M19.6706 5.4736C17.6806 3.8336 14.7206 4.1236 12.8906 5.9536L12.0006 6.8436L11.1106 5.9536C9.29063 4.1336 6.32064 3.8336 4.33064 5.4736C2.05064 7.3536 1.93063 10.7436 3.97063 12.7836L11.6406 20.4536C11.8406 20.6536 12.1506 20.6536 12.3506 20.4536L20.0206 12.7836C22.0706 10.7436 21.9506 7.3636 19.6706 5.4736Z",
  star: "M12 3.5L14.6 8.8L20.5 9.7L16.2 13.8L17.2 19.6L12 16.9L6.8 19.6L7.8 13.8L3.5 9.7L9.4 8.8Z",
  bookmark: "M7 3.5H17A1 1 0 0 1 18 4.5V20.5L12 16.5L6 20.5V4.5A1 1 0 0 1 7 3.5Z",
};

const pick = (value, options, fallback) => options.some(option => option.value === value) ? value : fallback;

// Only known values are saved; anything else falls back to the original look.
// "Don't show the button inside": a CSS selector the merchant types (for example their
// theme's upsell block). Only selector characters are kept; the storefront ignores one
// that is not valid. Cart drawers and the cart form are always skipped without it.
export const PDP_EXCLUDE_MAX = 300;
export function cleanSelector(value) {
  return String(value ?? "").replace(/[\p{Cc}<{};]/gu, "").trim().slice(0, PDP_EXCLUDE_MAX);
}

export function normalizePdpDesign(data = {}) {
  const minimum = Number(data.pdpSaveCountMin);
  const customIconEmpty = cleanCustomIcon(data.customIconEmpty);
  const customIconFilled = customIconEmpty ? cleanCustomIcon(data.customIconFilled) : "";
  const icon = pick(data.wishlistIcon, WISHLIST_ICONS, "heart");
  return {
    // "Your own" without an uploaded image falls back to the heart.
    wishlistIcon: icon === "custom" && !customIconEmpty ? "heart" : icon,
    customIconEmpty,
    customIconFilled,
    pdpBtnType: pick(data.pdpBtnType, PDP_BUTTON_TYPES, "icon_text"),
    pdpBtnStyle: pick(data.pdpBtnStyle, PDP_BUTTON_STYLES, "solid"),
    pdpBtnPosition: pick(data.pdpBtnPosition, PDP_BUTTON_POSITIONS, "below"),
    pdpShowSaveCount: data.pdpShowSaveCount === true || data.pdpShowSaveCount === "on" || data.pdpShowSaveCount === "true",
    pdpSaveCountMin: SAVE_COUNT_MINIMUMS.includes(minimum) ? minimum : 5,
    pdpExcludeSelector: cleanSelector(data.pdpExcludeSelector),
    // "Photo area (optional)": the theme's product photo box, for themes where it is not found automatically.
    pdpMediaSelector: cleanSelector(data.pdpMediaSelector),
  };
}
