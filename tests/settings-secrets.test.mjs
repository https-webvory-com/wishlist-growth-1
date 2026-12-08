import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import { load } from "./helpers/modules.mjs";

// A throwaway key made for this test run only.
const VAULT_KEY = randomBytes(32).toString("base64");
const SHOP = "a.myshopify.com";
const plain = value => JSON.parse(JSON.stringify(value));
const secrets = (key = VAULT_KEY) => load("app/utils/settings-secrets.server.js", {}, { process: { env: key ? { RECOVERY_CREDENTIAL_KEY: key } : {} }, console: { error() {} } });

test("keys are saved encrypted and read back as the original key", async () => {
  const api = await secrets();
  const saved = api.sealSecrets(SHOP, { klaviyoPrivateKey: "pk_live_123", brevoApiKey: "xkeysib-abc", mailchimpApiKey: "abc-us21", omnisendApiKey: "omni_key_1234567890", emailSender: "a@example.test" });
  for (const field of ["klaviyoPrivateKey", "brevoApiKey", "mailchimpApiKey", "omnisendApiKey"]) {
    assert.ok(api.sealedValue(saved[field]), field);
    assert.ok(!saved[field].includes("pk_live") && !saved[field].includes("xkeysib"));
  }
  assert.equal(saved.emailSender, "a@example.test");
  assert.deepEqual(plain(api.openSecrets({ shop: SHOP, ...saved })), { shop: SHOP, klaviyoPrivateKey: "pk_live_123", brevoApiKey: "xkeysib-abc", mailchimpApiKey: "abc-us21", omnisendApiKey: "omni_key_1234567890", emailSender: "a@example.test" });
});

test("keys saved before encryption still work", async () => {
  const api = await secrets();
  assert.equal(api.openSecrets({ shop: SHOP, klaviyoPrivateKey: "pk_old" }).klaviyoPrivateKey, "pk_old");
  assert.equal(api.openSecrets(null), null);
});

test("an encrypted key only opens for its own store and purpose", async () => {
  const api = await secrets();
  const { klaviyoPrivateKey } = api.sealSecrets(SHOP, { klaviyoPrivateKey: "pk_live_123" });
  assert.equal(api.openSecrets({ shop: "b.myshopify.com", klaviyoPrivateKey }).klaviyoPrivateKey, null);
  assert.equal(api.openSecrets({ shop: SHOP, brevoApiKey: klaviyoPrivateKey }).brevoApiKey, null);
});

test("without a vault key on the server, keys are saved and read as before", async () => {
  const api = await secrets("");
  assert.equal(api.sealSecrets(SHOP, { klaviyoPrivateKey: "pk_live_123" }).klaviyoPrivateKey, "pk_live_123");
  const sealed = (await secrets()).sealSecrets(SHOP, { klaviyoPrivateKey: "pk_live_123" }).klaviyoPrivateKey;
  // A key encrypted earlier cannot be read without the vault key: the store shows as not connected.
  assert.equal(api.openSecrets({ shop: SHOP, klaviyoPrivateKey: sealed }).klaviyoPrivateKey, null);
  assert.equal(await api.encryptSavedKeys({ settings: { findMany: () => assert.fail("nothing to do without a vault key") } }), 0);
});

test("the worker encrypts old plain keys once, and skips a row changed meanwhile", async () => {
  const api = await secrets();
  const rows = [
    { id: "s1", shop: SHOP, klaviyoPrivateKey: "pk_old", brevoApiKey: null, mailchimpApiKey: null, omnisendApiKey: null },
    { id: "s2", shop: "b.myshopify.com", klaviyoPrivateKey: null, brevoApiKey: "xkeysib-old", mailchimpApiKey: null, omnisendApiKey: null },
  ];
  const writes = [];
  const client = { settings: {
    findMany: async ({ take }) => rows.slice(0, take),
    updateMany: async ({ where, data }) => { writes.push({ where, data }); return { count: where.id === "s2" ? 0 : 1 }; },
  } };
  assert.equal(await api.encryptSavedKeys(client), 1);
  assert.equal(writes.length, 2);
  assert.deepEqual(plain(writes[0].where), { id: "s1", klaviyoPrivateKey: "pk_old" });
  assert.deepEqual(Object.keys(writes[0].data), ["klaviyoPrivateKey"]);
  assert.equal(api.openSecrets({ shop: SHOP, ...writes[0].data }).klaviyoPrivateKey, "pk_old");
  assert.deepEqual(plain(writes[1].where), { id: "s2", brevoApiKey: "xkeysib-old" });
});
