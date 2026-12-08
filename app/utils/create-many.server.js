// createMany that skips rows which already exist (unique key conflict).
// Production runs on Postgres, which supports `skipDuplicates`. Local development on
// the designer branch uses SQLite (DATABASE_URL "file:..."), where Prisma rejects that
// option, so there each row is created on its own and duplicates are ignored.
export function sqliteDatabase(url = typeof process === "undefined" ? "" : process.env.DATABASE_URL) {
  return String(url || "").startsWith("file:");
}

export async function createManySkippingDuplicates(model, data, url) {
  if (!sqliteDatabase(url)) return model.createMany({ data, skipDuplicates: true });
  let count = 0;
  for (const row of data) {
    try {
      await model.create({ data: row });
      count += 1;
    } catch (error) {
      if (error?.code !== "P2002") throw error;
    }
  }
  return { count };
}
