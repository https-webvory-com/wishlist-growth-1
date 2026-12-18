// Search engines, link previews and automated browsers. They load store pages (Googlebot runs
// the page's scripts too) but are not shoppers: their requests are not counted as views and
// get an empty wishlist without any database work. A request without a User-Agent still counts
// as a shopper, because a proxy may not pass every header on.
export const BOT_PATTERN = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|headless|lighthouse|pagespeed|prerender|python-requests|curl\/|wget|httpclient|axios|node-fetch|go-http|java\//i;

export function isBot(userAgent) {
  return typeof userAgent === "string" && BOT_PATTERN.test(userAgent);
}
