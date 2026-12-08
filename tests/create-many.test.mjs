import assert from "node:assert/strict";
import test from "node:test";
import { createManySkippingDuplicates, sqliteDatabase } from "../app/utils/create-many.server.js";

test("Postgres uses one createMany with skipDuplicates", async () => {
  const calls = [];
  const model = { createMany: async query => { calls.push(query); return { count: 2 }; }, create: () => assert.fail("no single creates on Postgres") };
  assert.deepEqual(await createManySkippingDuplicates(model, [{ a: 1 }, { a: 2 }], "postgresql://db.example.test/app"), { count: 2 });
  assert.deepEqual(calls, [{ data: [{ a: 1 }, { a: 2 }], skipDuplicates: true }]);
});

test("SQLite creates rows one by one and ignores only duplicate keys", async () => {
  const created = [];
  const model = { createMany: () => assert.fail("SQLite has no skipDuplicates"), create: async ({ data }) => {
    if (data.a === 2) throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
    created.push(data);
  } };
  assert.deepEqual(await createManySkippingDuplicates(model, [{ a: 1 }, { a: 2 }, { a: 3 }], "file:./dev.sqlite"), { count: 2 });
  assert.deepEqual(created, [{ a: 1 }, { a: 3 }]);
  const broken = { create: async () => { throw Object.assign(new Error("Disk full"), { code: "P1000" }); } };
  await assert.rejects(createManySkippingDuplicates(broken, [{ a: 1 }], "file:./dev.sqlite"), /Disk full/);
});

test("database type comes from the URL", () => {
  assert.equal(sqliteDatabase("file:./dev.sqlite"), true);
  assert.equal(sqliteDatabase("postgresql://db.example.test/app"), false);
  assert.equal(sqliteDatabase(""), false);
});
