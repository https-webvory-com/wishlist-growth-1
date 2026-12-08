import { credentialVaultReady, openCredential, sealCredential } from "./credential-vault.server.js";

// Email service API keys in Settings are saved encrypted with the credential vault
// (AES-256-GCM, bound to the shop and the key's purpose), like the Twilio and ad tokens.
// Keys saved before this change are plain text; they still work and the background worker
// encrypts them (encryptSavedKeys). If the server has no RECOVERY_CREDENTIAL_KEY, keys are
// saved as before (plain text) so no store loses its connection.
export const SECRET_FIELDS = {
  klaviyoPrivateKey: "klaviyo_key",
  brevoApiKey: "brevo_key",
  mailchimpApiKey: "mailchimp_key",
  omnisendApiKey: "omnisend_key",
};
const FIELDS = Object.keys(SECRET_FIELDS);

export function sealedValue(value) {
  return typeof value === "string" && /^v1\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}

// Values to write: secret fields that hold a plain key are encrypted when possible.
export function sealSecrets(shop, data) {
  if (!data) return data;
  const out = { ...data };
  if (!credentialVaultReady()) return out;
  for (const field of FIELDS) {
    if (typeof out[field] === "string" && out[field] && !sealedValue(out[field])) out[field] = sealCredential(out[field], shop, SECRET_FIELDS[field]);
  }
  return out;
}

// Settings as read from the database, with the secret fields usable again. A key that
// cannot be decrypted (vault key missing or changed) reads as not connected.
export function openSecrets(settings, shop = settings?.shop) {
  if (!settings) return settings;
  const out = { ...settings };
  for (const field of FIELDS) {
    if (!sealedValue(out[field])) continue;
    try {
      out[field] = openCredential(out[field], shop, SECRET_FIELDS[field]);
    } catch {
      console.error(`Saved ${field} for ${shop} cannot be read; the merchant must reconnect it.`);
      out[field] = null;
    }
  }
  return out;
}

// One-time move of plain keys saved before encryption. Run by the background worker; only
// updates a row whose keys did not change meanwhile. Returns how many rows were encrypted.
export async function encryptSavedKeys(client, take = 50) {
  if (!credentialVaultReady()) return 0;
  const rows = await client.settings.findMany({
    where: { OR: FIELDS.map(field => ({ AND: [{ [field]: { not: null } }, { NOT: { [field]: { startsWith: "v1." } } }] })) },
    select: { id: true, shop: true, ...Object.fromEntries(FIELDS.map(field => [field, true])) },
    take,
  });
  let count = 0;
  for (const row of rows) {
    const current = Object.fromEntries(FIELDS.map(field => [field, row[field]]));
    const sealed = sealSecrets(row.shop, current);
    const changed = Object.fromEntries(FIELDS.filter(field => sealed[field] !== current[field]).map(field => [field, sealed[field]]));
    if (!Object.keys(changed).length) continue;
    const updated = await client.settings.updateMany({ where: { id: row.id, ...Object.fromEntries(Object.keys(changed).map(field => [field, current[field]])) }, data: changed });
    count += updated.count;
  }
  return count;
}
