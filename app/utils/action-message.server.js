// Turns a rule the merchant hit (a limit, a value out of range, the last owner) into a
// message for the page's banner instead of an error page. Other errors still throw.
export const RULE_STATUSES = [400, 404, 409];

export async function asBannerMessage(run, statuses = RULE_STATUSES) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof Response && statuses.includes(error.status)) {
      const text = (await error.text().catch(() => "")).trim();
      return { error: text || "That change could not be saved. Please try again." };
    }
    throw error;
  }
}
