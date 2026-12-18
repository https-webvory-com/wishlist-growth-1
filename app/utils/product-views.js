// Product views, stored as daily totals instead of one Analytics row per view.
//
// A large store has hundreds of thousands of product views a day. One database row per view
// filled the server disk (2 GB in 11 days on a 100,000-product store) and made every report
// count millions of rows. Views are now kept as:
//   - ProductViewDay: one row per store per UTC day (the store's total), kept STORE_VIEW_DAYS;
//     used for the headline numbers, funnels, daily chart and "vs period before".
//   - VariantViewDay: one row per variant per UTC day, kept VARIANT_VIEW_DAYS; used for the
//     views column of product rows (Reports, Collections).
// A store's data policy ("Shopper activity", app/routes/app.security.jsx) can shorten both.
//
// No database import here: callers pass the Prisma client (the web app's, or the scheduled
// jobs process's), so tests can pass a stand-in.

export const DAY = 86400000;
const HOUR = 3600000;
export const VARIANT_VIEW_DAYS = 180;
export const STORE_VIEW_DAYS = 1100;

export const utcDay = time => new Date(Math.floor(new Date(time).getTime() / DAY) * DAY);
const dayKey = date => new Date(date).toISOString().slice(0, 10);

// Which days count in a period. A day's views belong to the period in which that UTC day
// begins, so two periods next to each other never count a day twice, and an N-day period
// counts N days. `exclusiveEnd` is for periods given as "before `to`" (a `lt` filter).
export function viewDayRange(from, to, exclusiveEnd = false) {
  const end = to.getTime();
  return { gte: new Date(Math.ceil(from.getTime() / DAY) * DAY), lte: new Date((exclusiveEnd ? Math.ceil(end / DAY) - 1 : Math.floor(end / DAY)) * DAY) };
}
const emptyRange = range => range && range.gte && range.lte && range.gte > range.lte;

// ---- Recording -------------------------------------------------------------------------
// Views are added up in memory and written every FLUSH_MS (or sooner when many are waiting):
// one statement per table instead of two writes per view. A restart loses at most the last
// few seconds of views. If the database cannot be reached, counts wait for the next try
// (up to KEEP_MAX different keys, so memory stays bounded).
const FLUSH_MS = 10000;
const FLUSH_AT = 2000;
const KEEP_MAX = 50000;
const pendingVariants = new Map();
const pendingStores = new Map();
let timer = null;
let writer = null;
let running = Promise.resolve();

export function recordView(client, shop, variantId, now = Date.now()) {
  writer = client;
  const day = dayKey(utcDay(now));
  const variantKey = `${shop}\t${variantId}\t${day}`, storeKey = `${shop}\t${day}`;
  pendingVariants.set(variantKey, (pendingVariants.get(variantKey) || 0) + 1);
  pendingStores.set(storeKey, (pendingStores.get(storeKey) || 0) + 1);
  if (pendingVariants.size >= FLUSH_AT) flushViews();
  else if (!timer) {
    timer = setTimeout(() => { timer = null; flushViews(); }, FLUSH_MS);
    timer.unref?.();
  }
}

// Writes everything waiting. Never rejects; resolves with the number of views written.
export function flushViews(client = writer) {
  if (timer) { clearTimeout(timer); timer = null; }
  const next = running.then(() => writePending(client)).catch(error => {
    console.error("[Views] Product views could not be written:", error?.message);
    return 0;
  });
  running = next;
  return next;
}

export function pendingViewCount() {
  let total = 0;
  for (const views of pendingStores.values()) total += views;
  return total;
}

function keepForLater(target, rows) {
  for (const [key, views] of rows) {
    if (!target.has(key) && target.size >= KEEP_MAX) continue;
    target.set(key, (target.get(key) || 0) + views);
  }
}

async function writePending(client) {
  if (!client || (!pendingStores.size && !pendingVariants.size)) return 0;
  const variants = [...pendingVariants], stores = [...pendingStores];
  pendingVariants.clear(); pendingStores.clear();
  if (variants.length) {
    const columns = [[], [], [], []];
    for (const [key, views] of variants) { const [shop, variantId, day] = key.split("\t"); columns[0].push(shop); columns[1].push(variantId); columns[2].push(day); columns[3].push(views); }
    try {
      await client.$executeRaw`INSERT INTO "VariantViewDay" ("shop", "variantId", "day", "views")
        SELECT input.shop, input.variant, input.day::date, input.views
        FROM UNNEST(${columns[0]}::text[], ${columns[1]}::text[], ${columns[2]}::text[], ${columns[3]}::int[]) AS input(shop, variant, day, views)
        ON CONFLICT ("shop", "variantId", "day") DO UPDATE SET "views" = "VariantViewDay"."views" + EXCLUDED."views"`;
    } catch (error) {
      keepForLater(pendingVariants, variants);
      console.error("[Views] Product views per variant were not saved yet; retrying later:", error?.code || error?.message);
    }
  }
  if (!stores.length) return 0;
  const columns = [[], [], []];
  let written = 0;
  for (const [key, views] of stores) { const [shop, day] = key.split("\t"); columns[0].push(shop); columns[1].push(day); columns[2].push(views); written += views; }
  try {
    await client.$executeRaw`INSERT INTO "ProductViewDay" ("shop", "day", "views")
      SELECT input.shop, input.day::date, input.views
      FROM UNNEST(${columns[0]}::text[], ${columns[1]}::text[], ${columns[2]}::int[]) AS input(shop, day, views)
      ON CONFLICT ("shop", "day") DO UPDATE SET "views" = "ProductViewDay"."views" + EXCLUDED."views"`;
    return written;
  } catch (error) {
    keepForLater(pendingStores, stores);
    console.error("[Views] Store product views were not saved yet; retrying later:", error?.code || error?.message);
    return 0;
  }
}

// ---- Reading ---------------------------------------------------------------------------
const dayWhere = range => (range ? { day: { ...(range.gte ? { gte: range.gte } : {}), ...(range.lte ? { lte: range.lte } : {}) } } : {});

// The store's product views on the days of `range` ({ gte, lte } days; null = every day kept).
export async function storeViews(client, shop, range) {
  if (emptyRange(range)) return 0;
  const result = await client.productViewDay.aggregate({ where: { shop, ...dayWhere(range) }, _sum: { views: true } });
  return Number(result?._sum?.views || 0);
}

// The store's product views per day ("YYYY-MM-DD" → views) on the days of `range`.
export async function storeViewsByDay(client, shop, range) {
  if (emptyRange(range)) return new Map();
  const rows = await client.productViewDay.findMany({ where: { shop, ...dayWhere(range) }, select: { day: true, views: true } });
  return new Map(rows.map(row => [dayKey(row.day), Number(row.views)]));
}

// Product views per variant (variantId → views) on the days of `range`, for the given
// variants only, read in batches.
const ID_BATCH = 1000;
export async function variantViews(client, shop, variantIds, range) {
  const views = new Map();
  if (emptyRange(range)) return views;
  for (let start = 0; start < variantIds.length; start += ID_BATCH) {
    const rows = await client.variantViewDay.groupBy({ by: ["variantId"], where: { shop, variantId: { in: variantIds.slice(start, start + ID_BATCH) }, ...dayWhere(range) }, _sum: { views: true } });
    for (const row of rows) views.set(row.variantId, Number(row._sum?.views || 0));
  }
  return views;
}

// The first day product views per variant are still kept, as of `now`.
export const variantViewsKeptFrom = (now = new Date()) => utcDay(now.getTime() - VARIANT_VIEW_DAYS * DAY);

// ---- Scheduled jobs (scripts/scheduled-jobs.mjs) ---------------------------------------
// Moves views recorded the old way (one Analytics row each) into the daily totals, one hour
// of one store at a time, oldest first. Each step deletes the rows and adds their counts in
// one statement, so a view is never lost or counted twice, even if the process stops midway.
// Stops after `budgetMs` and continues on the next run. Returns how many views were moved.
export async function convertRawViews(client, shops, { now = new Date(), budgetMs = 15000, clock = Date.now } = {}) {
  const started = clock();
  const variantFrom = variantViewsKeptFrom(now).toISOString();
  let moved = 0;
  for (const shop of shops) {
    while (clock() - started < budgetMs) {
      const oldest = await client.analytics.findFirst({ where: { shop, eventType: "VIEW" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } });
      if (!oldest) break;
      const hour = Math.floor(new Date(oldest.createdAt).getTime() / HOUR) * HOUR;
      const from = new Date(hour).toISOString(), to = new Date(hour + HOUR).toISOString();
      // createdAt is stored in UTC without a time zone; the ISO strings are read as that.
      const rows = await client.$queryRaw`WITH moved AS (
          DELETE FROM "Analytics" WHERE "shop" = ${shop} AND "eventType" = 'VIEW' AND "createdAt" >= ${from}::timestamp AND "createdAt" < ${to}::timestamp
          RETURNING "variantId", "createdAt"
        ), per_variant AS (
          INSERT INTO "VariantViewDay" ("shop", "variantId", "day", "views")
          SELECT ${shop}::text, "variantId", "createdAt"::date, COUNT(*)::int FROM moved WHERE "createdAt" >= ${variantFrom}::timestamp GROUP BY 2, 3
          ON CONFLICT ("shop", "variantId", "day") DO UPDATE SET "views" = "VariantViewDay"."views" + EXCLUDED."views"
          RETURNING 1
        ), per_store AS (
          INSERT INTO "ProductViewDay" ("shop", "day", "views")
          SELECT ${shop}::text, "createdAt"::date, COUNT(*)::int FROM moved GROUP BY 2
          ON CONFLICT ("shop", "day") DO UPDATE SET "views" = "ProductViewDay"."views" + EXCLUDED."views"
          RETURNING 1
        )
        SELECT COUNT(*)::int AS moved FROM moved`;
      const count = Number(rows?.[0]?.moved || 0);
      moved += count;
      if (!count) break;
    }
  }
  return moved;
}

// Deletes daily totals past their keeping period, and earlier for a store whose data policy
// keeps shopper activity for less time. Run once a day.
export async function pruneViewDays(client, now = new Date(), policies = []) {
  const variantCutoff = variantViewsKeptFrom(now), storeCutoff = utcDay(now.getTime() - STORE_VIEW_DAYS * DAY);
  let variants = Number((await client.variantViewDay.deleteMany({ where: { day: { lt: variantCutoff } } }))?.count || 0);
  let stores = Number((await client.productViewDay.deleteMany({ where: { day: { lt: storeCutoff } } }))?.count || 0);
  for (const policy of policies) {
    if (!policy?.shop || !Number.isSafeInteger(policy.activityDays)) continue;
    const cutoff = utcDay(now.getTime() - policy.activityDays * DAY);
    if (cutoff > variantCutoff) variants += Number((await client.variantViewDay.deleteMany({ where: { shop: policy.shop, day: { lt: cutoff } } }))?.count || 0);
    if (cutoff > storeCutoff) stores += Number((await client.productViewDay.deleteMany({ where: { shop: policy.shop, day: { lt: cutoff } } }))?.count || 0);
  }
  return { variants, stores };
}
