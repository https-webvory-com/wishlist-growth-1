// Product-card heart: how it stays visible on top of product photos.
// "circle" puts the heart on a small white circle (default, readable on any photo),
// "shadow" adds a soft glow around the heart only, "none" is the bare heart.
export const CARD_ICON_BACKGROUNDS = [
  { label: "White circle", value: "circle" },
  { label: "Soft glow", value: "shadow" },
  { label: "None", value: "none" },
];

export const CARD_ICON_DEFAULTS = {
  cardIconBackground: "circle",
  cardIconOutlineColor: "#121212",
  // Same three looks for the remove (X) button on the wishlist page photos.
  wishlistPageRemoveBg: "circle",
};

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

// Only known values are saved; anything else falls back to the default look.
const pickBackground = (value) =>
  CARD_ICON_BACKGROUNDS.some((option) => option.value === value) ? value : "circle";

export function normalizeCardIcon(data = {}) {
  const outline = String(data.cardIconOutlineColor ?? "").trim();
  return {
    cardIconBackground: pickBackground(data.cardIconBackground),
    cardIconOutlineColor: HEX.test(outline) ? outline : CARD_ICON_DEFAULTS.cardIconOutlineColor,
    wishlistPageRemoveBg: pickBackground(data.wishlistPageRemoveBg),
  };
}
