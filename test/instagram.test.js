import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { sendDM, sendPrivateReply, splitMessage } from "../lib/instagram.js";
import { mockFetch, sentDMs, setEnv } from "../test-support/helpers.js";

beforeEach(setEnv);

test("every request has a time limit", async () => {
  const calls = mockFetch();
  await sendDM("fan1", "hi");
  assert.ok(calls[0].options.signal instanceof AbortSignal);
});

test("sends the link as text when Instagram refuses the button", async (t) => {
  t.mock.method(console, "warn", () => {});
  const calls = mockFetch((url, { body }) =>
    body.includes("template") ? Response.json({ error: "bad button" }, { status: 400 }) : undefined
  );
  await sendPrivateReply("c1", "Here you go", "Open", "https://example.com");
  assert.equal(sentDMs(calls)[1].message.text, "Here you go\n\nhttps://example.com");
});

test("does not send a second DM when the first one timed out", async () => {
  const calls = mockFetch(() => {
    throw new DOMException("timed out", "TimeoutError");
  });
  await assert.rejects(sendPrivateReply("c1", "Here you go", "Open", "https://example.com"));
  assert.equal(calls.length, 1);
});

test("short text stays in one DM", () => {
  assert.deepEqual(splitMessage("hello there"), ["hello there"]);
});

test("long Arabic text is split between words, with nothing lost", () => {
  const text = "السعر يختلف حسب المشروع ".repeat(60).trim();
  const parts = splitMessage(text);
  assert.ok(parts.length > 1);
  assert.ok(parts.every((p) => Buffer.byteLength(p) <= 1000));
  assert.equal(parts.join(" "), text);
});

test("text without spaces is split without breaking an emoji", () => {
  const parts = splitMessage("🙏".repeat(300));
  assert.equal(parts.join(""), "🙏".repeat(300));
  assert.ok(parts.every((p) => Buffer.byteLength(p) <= 1000));
});

test("long replies are sent in order", async () => {
  const calls = mockFetch();
  await sendDM("fan1", `${"a ".repeat(600)}end`);
  const texts = sentDMs(calls).map((b) => b.message.text);
  assert.equal(texts.length, 2);
  assert.ok(texts[1].endsWith("end"));
});
