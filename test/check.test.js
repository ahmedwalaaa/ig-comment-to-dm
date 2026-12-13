import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { checkSetup } from "../lib/check.js";
import { MY_ID, mockFetch, setEnv } from "../test-support/helpers.js";

beforeEach(setEnv);

const problems = async () => (await checkSetup()).filter((r) => !r.ok).map((r) => r.text);
const account = (id = MY_ID) => Response.json({ user_id: id, username: "my_shop" });

test("finds nothing wrong with a good setup, and sends nothing", async () => {
  const calls = mockFetch(() => account());
  assert.deepEqual(await problems(), []);
  assert.ok(calls.every((c) => (c.options.method ?? "GET") === "GET"));
});

test("reports missing settings and a user ID from another account", async () => {
  delete process.env.APP_SECRET;
  mockFetch(() => account("999"));
  const found = await problems();
  assert.ok(found.includes("APP_SECRET is missing"));
  assert.ok(found.some((t) => t.includes("IG_USER_ID should be 999")));
});

test("reports an expired token", async () => {
  mockFetch(() => Response.json({ error: { message: "expired" } }, { status: 400 }));
  assert.match((await problems())[0], /may have expired/);
});

test("reports a DM that is too long and a broken button link", async () => {
  process.env.SHEET_TRIGGERS_CSV_URL = "https://sheet.test/triggers";
  const csv = `keywords,dm_text,button_url\naudit,${"س".repeat(600)},example.com`;
  mockFetch((url) => (url.includes("sheet.test") ? new Response(csv) : account()));
  const found = await problems();
  assert.ok(found.some((t) => t.includes("too long")));
  assert.ok(found.some((t) => t.includes("button_url")));
});
