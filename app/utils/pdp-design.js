// Product page wishlist button design (Appearance -> Product page). Shared by the admin
// form, its preview and the save-count API. The storefront snippet
// (extensions/theme-extension/snippets/wishlistIconInProducts.liquid) reads the same
// values from /apps/wishlist/customization.
export const WISHLIST_ICONS = [
  { value: "heart", label: "Heart" },
  { value: "star", label: "Star" },
  { value: "bookmark", label: "Bookmark" },
];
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
  // A round icon button on the main product image (top right corner).
  { value: "image", label: "On product image" },
];
// Positions next to the theme's add to cart button (everything except "image").
export const PDP_CART_POSITIONS = PDP_BUTTON_POSITIONS.filter(option => option.value !== "image");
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
export function normalizePdpDesign(data = {}) {
  const minimum = Number(data.pdpSaveCountMin);
  return {
    wishlistIcon: pick(data.wishlistIcon, WISHLIST_ICONS, "heart"),
    pdpBtnType: pick(data.pdpBtnType, PDP_BUTTON_TYPES, "icon_text"),
    pdpBtnStyle: pick(data.pdpBtnStyle, PDP_BUTTON_STYLES, "solid"),
    pdpBtnPosition: pick(data.pdpBtnPosition, PDP_BUTTON_POSITIONS, "below"),
    pdpShowSaveCount: data.pdpShowSaveCount === true || data.pdpShowSaveCount === "on" || data.pdpShowSaveCount === "true",
    pdpSaveCountMin: SAVE_COUNT_MINIMUMS.includes(minimum) ? minimum : 5,
  };
}
