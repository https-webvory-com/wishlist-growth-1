// Content of the Help & FAQ page (/app/faq). Plain language for merchants and new staff.
// `page` links an answer to an admin page; answers whose page is hidden for the current
// store, rollout, plan or role are not shown. Keep answers true to the code and update
// them when a feature changes (see WORK_LOG.md, "Help & FAQ").

export const QUICK_START = [
  { title: "Switch the app on in your theme", text: "In the theme editor, turn on the \"Wishlist Auto-Inject\" app embed and save. Hearts and the header wishlist icon appear.", page: "/app/customization", link: "See setup steps" },
  { title: "Add the wishlist page", text: "Open your wishlist page (/pages/wishlist) in the theme editor, add the \"Wishlist Page\" block and save.", page: "/app/customization", link: "See setup steps" },
  { title: "Make it look like your store", text: "Pick the heart, button colours, grid and wishlist page text, then click Publish changes.", page: "/app/customization", link: "Open Appearance" },
  { title: "Bring shoppers back", text: "On a paid plan, turn on price drop and stock alerts and choose Shopify Flow or Klaviyo to send them.", page: "/app/settings", link: "Set up alerts" },
];

export const FAQ_SECTIONS = [
  {
    id: "start", title: "Getting started", icon: "🚀", sub: "Setup and the first things to do.",
    items: [
      { q: "What does Wishlist Growth do?", a: ["Shoppers save products they like to a wishlist on your store. You see what they save and what they later buy, and the app can bring them back with price drop and stock alerts (and reminders, where available)."], tags: "about overview intro what" },
      { q: "How do I show the wishlist on my store?", a: ["1. Online Store → Themes → Customize → App embeds: switch on \"Wishlist Auto-Inject\" and save. This adds hearts on products, the product-page button and a heart with a count in the header.", "2. Open the wishlist page (/pages/wishlist) in the theme editor, Add block → \"Wishlist Page\", and save. If the page does not exist yet, it is created the first time someone clicks the header heart.", "3. Optional: Settings → Checkout → Customize → Profile page, add the \"Wishlist Growth\" block so shoppers see their wishlist in their account."], page: "/app/customization", link: "Open Appearance", tags: "install theme embed setup enable heart button auto-inject block page" },
      { q: "The setup steps always show. Did I do something wrong?", a: ["No. The app cannot see whether the embed and block are switched on in your theme, so the steps stay visible. Check your store to confirm the heart and wishlist page appear."], page: "/app/customization", link: "Open Appearance", tags: "setup steps checklist detect" },
      { q: "I made changes but the store still looks the same.", a: ["Click Publish changes on Appearance, then refresh your store page (your browser may keep the old version for a moment).", "Also check that \"Wishlist Auto-Inject\" is still on in the theme editor and that your plan limit is not reached - when it is, the wishlist hides on the store."], page: "/app/customization", link: "Open Appearance", tags: "not showing missing publish cache hidden" },
      { q: "Where do I find something in the menu?", a: ["The menu has groups such as Dashboard, Reports, Customers, Marketing, Storefront, Settings and Help. Click a group, then use the tabs at the top of the page to move between its pages. You only see pages your role and plan allow."], tags: "menu navigation tabs find" },
    ],
  },
  {
    id: "storefront", title: "Wishlist on your store", icon: "♡", sub: "What shoppers see and how to change it.",
    items: [
      { q: "Can shoppers use the wishlist without an account?", a: ["Yes. Guests can save products without logging in; the list is kept on that browser. When they log in, their guest list is joined with their account list (duplicates are removed)."], tags: "guest login account logged merge" },
      { q: "How do I change the heart, colours or wishlist page text?", a: ["Appearance has four tabs: Hearts & grid, Buttons & counter, Wishlist page, and Messages & access. The preview updates as you change things. Click Publish changes when you are happy."], page: "/app/customization", link: "Open Appearance", tags: "design color colour style heart icon button text page" },
      { q: "What do shoppers see in their customer account?", a: ["If you added the \"Wishlist Growth\" block to the Profile page, signed-in shoppers see \"From Your Wishlist\" with each item, its saved price, an Add to cart (or Sold out) button and a link to manage the wishlist."], tags: "customer account profile block" },
      { q: "Can shoppers share their wishlist?", a: ["Yes. The Share button on the wishlist page creates a link. Whoever opens it gets those products added to their own wishlist - these additions count towards your plan limit."], tags: "share link social" },
      { q: "Which languages does the wishlist support?", a: ["Store text comes in English, German, Spanish, French, Italian and Portuguese, following your store language. Any label you type on Appearance replaces the translated text."], page: "/app/customization", link: "Open Appearance", tags: "language translation locale french german spanish" },
      { q: "What are the extra Features?", a: ["Features lets you switch on: a floating wishlist button, opening the wishlist as a side panel, product suggestions, a sticky button on phones, and saving guest wishlists (asks guests for email updates). Each switch says what it does."], page: "/app/experience", link: "Open Features", tags: "drawer floating side panel sticky mobile recommendations suggestions guest" },
      { q: "Can shared wishlists show my brand?", a: ["Yes. Features → Branded shared lists lets you set a name, colour and logo, and optionally your own domain for shared lists."], page: "/app/experience", link: "Open Features", tags: "branding brand domain logo shared" },
    ],
  },
  {
    id: "reports", title: "Dashboard & reports", icon: "📊", sub: "Understanding the numbers.",
    items: [
      { q: "What does the Dashboard show?", a: ["Saves, add-to-carts and orders for the period you pick, a trend chart, your top saved products, recent activity and a \"Needs your attention\" list."], page: "/app", link: "Open Dashboard", tags: "dashboard overview numbers stats" },
      { q: "When does a sale count as coming from the wishlist?", a: ["When the shopper adds the product to cart from the wishlist page or wishlist panel (or arrives through a campaign link) and then orders. The order is recorded automatically; refunds and cancellations are taken off later.", "If a shopper saves a product but buys it another way (for example from the normal product page), it is not counted. Buy rate = products bought after saving ÷ products saved."], tags: "conversion purchase revenue buy rate attribution sales counted" },
      { q: "Why are amounts shown per currency?", a: ["Amounts are recorded in your store currency. If you have orders in more than one currency, each currency is shown separately and never converted or added together."], tags: "currency money multi currency markets" },
      { q: "Where are the detailed reports?", a: ["Wishlist reports shows what shoppers save, what they buy and what to restock, in the tabs Overview, Products, Shoppers and Restock. Each can be exported as CSV or Excel."], page: "/app/reports", link: "Open Wishlist reports", tags: "reports export csv excel products inventory restock" },
      { q: "How do campaigns work?", a: ["Campaigns creates tracking links you share in an email, post or ad. A purchase counts for a campaign when the shopper allowed tracking and buys within 7 days of the visit. Campaigns does not send emails or spend ad money."], page: "/app/campaigns", link: "Open Campaigns", tags: "campaign utm link roi profit tracking" },
      { q: "Can reports be sent to my team automatically?", a: ["Yes, with Scheduled reports. Pick a report and how often. Shopify Flow then fires \"Wishlist report ready\"; build a Flow that emails your staff the report link. Shopify Flow must be on in Alerts & integrations."], page: "/app/report-schedules", link: "Open Scheduled reports", tags: "schedule email weekly automatic flow" },
    ],
  },
  {
    id: "customers", title: "Customers & privacy", icon: "👤", sub: "Who saved what, and data requests.",
    items: [
      { q: "Can I see which customers saved which products?", a: ["Yes. Customers lists signed-in shoppers who have a wishlist, with search, filters, export and a details panel. Guests are not listed. Names and emails are read from Shopify, not stored by the app."], page: "/app/customers", link: "Open Customers", tags: "customers shoppers who saved guests" },
      { q: "A customer asked for their data or to be deleted. What do I do?", a: ["Nothing extra. Shopify sends these requests to the app automatically. A deletion request removes that customer's wishlists and activity. A data request creates an export you can download on Data requests."], page: "/app/data-requests", link: "Open Data requests", tags: "gdpr privacy delete erase export request redact" },
      { q: "What happens to my data if I uninstall the app?", a: ["All of the store's app data (wishlists, activity, settings, appearance, team and history) is deleted when the app is uninstalled. Export anything you need first."], tags: "uninstall remove delete data" },
      { q: "How long is data kept?", a: ["By default nothing is deleted. In Data retention you can choose to delete old activity, inactive guest lists and old audit entries after a period you pick. Saves and purchases are always kept."], page: "/app/security", link: "Open Data retention", tags: "retention delete cleanup old data" },
    ],
  },
  {
    id: "marketing", title: "Alerts, reminders & emails", icon: "✉", sub: "Bringing shoppers back to buy.",
    items: [
      { q: "What alerts can shoppers get?", a: ["Price drop: the product's price falls below the price when it was saved. Sold out, back in stock, and low stock (drops to 5 or fewer). Stock alerts only work for products where Shopify tracks inventory.", "Price drops are grouped: the app waits an hour after the first drop, then sends one email with up to 6 of the shopper's products (biggest drop first) and how many more are on sale. A shopper gets at most one price drop email a day, so a store-wide sale does not flood them. Stock alerts still go out right away. To show the extra products in Shopify Flow emails, copy the price drop template again from Email templates. In Klaviyo, the event has an items list you can loop over.", "Alerts go only to signed-in shoppers who saved the product and are subscribed to email marketing in Shopify, and who have not unsubscribed from wishlist emails. They need a paid plan and Shopify Flow or Klaviyo set up.", "The same rule applies to the events the app sends to Klaviyo and Shopify Flow (added to wishlist, removed, added to cart): shoppers who are not subscribed are skipped."], page: "/app/settings", link: "Open Alerts & integrations", tags: "price drop back in stock low stock sold out notification" },
      { q: "How are the emails sent?", a: ["Through Shopify Flow, Klaviyo, or both. With Shopify Flow, the app fires a trigger and your Flow workflow sends the email. With Klaviyo, paste your public and private API keys and build Klaviyo flows on the metrics Wishlist Price Drop, Wishlist Back in Stock, Wishlist Low Stock and Wishlist Out of Stock.", "Having the app connected is not enough on its own: the Flow workflow or Klaviyo flow must be built and turned on."], page: "/app/settings", link: "Open Alerts & integrations", tags: "klaviyo shopify flow shopify email api key metrics" },
      { q: "How do reminders work?", a: ["Reminders can go out 1 hour, 1 day, 3 days and 7 days after a product is saved; the 3-day one can include a discount. Choose the sending service (for example Shopify Flow or Klaviyo). Only shoppers subscribed to email marketing get them (SMS needs SMS consent), and they can unsubscribe."], page: "/app/recovery", link: "Open Reminders", tags: "reminder abandoned follow up discount timing sms" },
      { q: "What is the difference between Reminders and Email templates?", a: ["Reminders decides when and how reminders go out and shows their results.", "Email templates decides how the emails look: pick a template, add your logo and links, then copy the HTML into your Shopify Flow email."], page: "/app/template_customize", link: "Open Email templates", tags: "reminder template design email look html" },
      { q: "Why can't I turn alerts on?", a: ["Alerts, integrations, reminders and email templates need a paid plan. On Free these pages show a See plans button. On a paid plan that reached its monthly save limit, alerts, reminders and email templates keep working; ad and report integrations pause until the reset or an upgrade."], page: "/app/pricing", link: "See plans", tags: "locked disabled free plan alerts" },
    ],
  },
  {
    id: "billing", title: "Plans & billing", icon: "💳", sub: "Prices, limits and changing plan.",
    items: [
      { q: "What plans are there?", a: ["Free: $0, 500 wishlist saves for the life of the store. Starter: $15 a month or $150 a year, 1,500 saves a month, with reminders, price drop, stock alerts and Klaviyo. Pro: $39 a month or $390 a year, unlimited saves.", "Paid plans start with a 7-day free trial and are billed on your Shopify invoice."], page: "/app/pricing", link: "Open Plans & billing", tags: "price cost plan free starter pro annual trial" },
      { q: "What counts towards my limit?", a: ["Each time a product is saved to a wishlist (including products added from a shared link). Views, removals and purchases do not count, and removing a product does not give the save back.", "On Free the count is for the store's whole life. On monthly plans it resets each billing month; on annual plans each calendar month. Plans & billing shows your usage."], page: "/app/pricing", link: "See my usage", tags: "limit usage count actions saves" },
      { q: "What happens when the limit is reached?", a: ["New saves are refused and the hearts, product button and header icon hide on your store until you upgrade (or the monthly reset). On a paid plan, price drop and stock alerts and reminders keep going to shoppers who already saved products; ad and report integrations pause. Saved data is kept and shoppers still see their items in their account."], page: "/app/pricing", link: "Open Plans & billing", tags: "limit reached exceeded paused stopped hidden" },
      { q: "How do I upgrade, downgrade or cancel?", a: ["Open Plans & billing. Upgrading takes you to Shopify to approve the charge. Cancel Plan on your current paid plan moves you back to Free straight away."], page: "/app/pricing", link: "Open Plans & billing", tags: "upgrade downgrade cancel change plan" },
    ],
  },
  {
    id: "team", title: "Team & stores", icon: "👥", sub: "Staff access and several stores.",
    items: [
      { q: "Can I limit what each staff member sees?", a: ["Yes, with Team roles. Owner: everything. Admin: everything except managing owners and admins. Marketing: reports, appearance, reminders and alerts. Analyst: reports and audit history, read only. Support: customers and privacy requests.", "Add a person with their Shopify staff ID (Shopify admin → Settings → Users). Everyone can always open Plans & billing and this Help page."], page: "/app/team", link: "Open Team", tags: "role staff permission access marketing analyst support admin owner" },
      { q: "Team says roles are not turned on. Why?", a: ["Until roles are turned on, everyone with app access can use every page except Team. Roles start when the app administrator sets up the store owner; the owner then opens the app and adds everyone else. The Team page shows the steps and your staff ID."], page: "/app/team", link: "Open Team", tags: "roles not turned on owner unassigned" },
      { q: "A staff member only sees Plans & billing and Help.", a: ["Their staff ID has no role yet. Ask the owner or an admin to give them a role on the Team page."], page: "/app/team", link: "Open Team", tags: "unassigned no access missing pages" },
      { q: "I run several stores. Can I compare them?", a: ["Yes. Stores shows the numbers of every store where you have a reporting role, side by side; click a column to sort. A store appears after you open the app inside it once. Agencies can keep client notes in Client records."], page: "/app/organization", link: "Open Stores", tags: "multi store several compare portfolio agency client" },
    ],
  },
  {
    id: "settings", title: "POS, headless & history", icon: "⚙", sub: "For stores that need more.",
    items: [
      { q: "Can staff use wishlists in Shopify POS?", a: ["Yes. Add the POS user IDs that may use it in POS & Hydrogen and switch it on. In POS, open a customer and use the \"Customer Wishlist\" action to load the wishlist and add items to the POS cart. POS sales are not counted as wishlist sales."], page: "/app/connections", link: "Open POS & Hydrogen", tags: "pos point of sale in store counter" },
      { q: "We have a custom Hydrogen storefront. Does it work?", a: ["Yes, with developer setup. Generate a server key in POS & Hydrogen (shown only once) and follow the Hydrogen guide that comes with the app. Sales on a headless store are not counted as wishlist sales yet."], page: "/app/connections", link: "Open POS & Hydrogen", tags: "hydrogen headless developer api key" },
      { q: "How do I see who changed something?", a: ["Audit history lists changes and access with who did it and when. Pick an action in the Show box to filter."], page: "/app/audit", link: "Open Audit history", tags: "audit log history who changed" },
    ],
  },
];
