import crypto from "node:crypto";

export const MY_ID = "1784000";
export const SECRET = "test-secret";

/** Settings every webhook test starts from. No sheet links, so config.js is used. */
export function setEnv() {
  Object.assign(process.env, {
    IG_USER_ID: MY_ID,
    IG_ACCESS_TOKEN: "test-token",
    APP_SECRET: SECRET,
    VERIFY_TOKEN: "verify-me",
  });
  delete process.env.SHEET_TRIGGERS_CSV_URL;
  delete process.env.SHEET_REPLIES_CSV_URL;
  delete process.env.VERCEL;
}

/** Replace fetch with a recorder. `respond(url, options)` can return a Response or throw. */
export function mockFetch(respond = () => undefined) {
  const calls = [];
  globalThis.fetch = async (url, options = {}) => {
    const call = { url: String(url), options, body: options.body ? JSON.parse(options.body) : null };
    calls.push(call);
    return (await respond(call.url, options)) ?? Response.json({ data: [] });
  };
  return calls;
}

export const sentDMs = (calls) => calls.filter((c) => c.url.endsWith("/messages")).map((c) => c.body);

export function sign(body, secret = SECRET) {
  return "sha256=" + crypto.createHmac("sha256", secret).update(body).digest("hex");
}

export function webhookRequest(body, headers = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body);
  return new Request("https://example.com/api/webhook", { method: "POST", body: raw, headers });
}

export const commentEvent = (value) => ({
  object: "instagram",
  entry: [{ changes: [{ field: "comments", value }] }],
});

export const dmEvent = (message, sender = "fan1") => ({
  object: "instagram",
  entry: [{ messaging: [{ sender: { id: sender }, message }] }],
});
