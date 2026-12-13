import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { GET, POST, handleEvent } from "../api/webhook.js";
import { DEFAULT_DM_REPLY } from "../config.js";
import { MY_ID, commentEvent, dmEvent, mockFetch, sentDMs, setEnv, sign, webhookRequest } from "../test-support/helpers.js";

beforeEach(setEnv);

test("answers Meta's verification request only with the right token", async () => {
  const url = "https://example.com/api/webhook?hub.mode=subscribe&hub.challenge=42&hub.verify_token=";
  const ok = GET(new Request(url + "verify-me"));
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), "42");
  assert.equal(GET(new Request(url + "wrong")).status, 403);
});

test("accepts a signed event and rejects a missing or wrong signature", async () => {
  mockFetch();
  const body = JSON.stringify({ object: "page" });
  const post = (headers) => POST(webhookRequest(body, headers)).then((r) => r.status);
  assert.equal(await post({ "x-hub-signature-256": sign(body) }), 200);
  assert.equal(await post({ "x-hub-signature-256": sign(body, "other-secret") }), 401);
  assert.equal(await post({}), 401);
});

test("without APP_SECRET, deployed events are rejected and local ones still work", async (t) => {
  mockFetch();
  t.mock.method(console, "error", () => {});
  delete process.env.APP_SECRET;
  const post = () => POST(webhookRequest({ object: "page" })).then((r) => r.status);
  assert.equal(await post(), 200);
  process.env.VERCEL = "1";
  assert.equal(await post(), 401);
});

test("rejects a signed body that is not JSON", async () => {
  const res = await POST(webhookRequest("nope", { "x-hub-signature-256": sign("nope") }));
  assert.equal(res.status, 400);
});

test("a keyword comment gets a DM and a public reply", async () => {
  const calls = mockFetch();
  await handleEvent(commentEvent({ id: "c-keyword", text: "Audit please", from: { id: "fan1" } }));
  assert.deepEqual(sentDMs(calls)[0].recipient, { comment_id: "c-keyword" });
  assert.ok(calls.some((c) => c.url.endsWith("/c-keyword/replies")));
});

test("ignores other comments, its own comments and replies inside threads", async () => {
  const calls = mockFetch();
  await handleEvent(commentEvent({ id: "c-other", text: "nice video", from: { id: "fan1" } }));
  await handleEvent(commentEvent({ id: "c-own", text: "audit", from: { id: MY_ID } }));
  await handleEvent(commentEvent({ id: "c-thread", text: "audit", from: { id: "fan1" }, parent_id: "c1" }));
  assert.equal(calls.length, 0);
});

test("one failing event does not stop the others in the same batch", async (t) => {
  t.mock.method(console, "error", () => {});
  const calls = mockFetch((url, { body }) =>
    body?.includes("c-broken") ? Response.json({ error: "gone" }, { status: 400 }) : undefined
  );
  const body = commentEvent({ id: "c-broken", text: "audit", from: { id: "fan1" } });
  body.entry.push(...commentEvent({ id: "c-fine", text: "audit", from: { id: "fan2" } }).entry);
  await handleEvent(body);
  assert.ok(sentDMs(calls).some((dm) => dm.recipient.comment_id === "c-fine"));
});

test("a DM with a keyword gets that reply", async () => {
  const calls = mockFetch();
  await handleEvent(dmEvent({ mid: "m-price", text: "How much is it?" }));
  assert.match(sentDMs(calls)[0].message.text, /exact quote/);
});

test("the default reply is not sent twice in a row", async () => {
  const history = (messages) => (url) =>
    url.includes("/conversations") ? Response.json({ data: [{ messages: { data: messages } }] }) : undefined;

  let calls = mockFetch(history([]));
  await handleEvent(dmEvent({ mid: "m-default-1", text: "hello" }));
  assert.equal(sentDMs(calls)[0].message.text, DEFAULT_DM_REPLY);

  calls = mockFetch(history([{ message: "hello", from: { id: "fan1" } }, { message: DEFAULT_DM_REPLY, from: { id: MY_ID } }]));
  await handleEvent(dmEvent({ mid: "m-default-2", text: "anyone there" }));
  assert.equal(sentDMs(calls).length, 0);
});

test("an event delivered twice is answered once", async () => {
  const calls = mockFetch();
  const dm = dmEvent({ mid: "m-twice", text: "price" });
  const comment = commentEvent({ id: "c-twice", text: "audit", from: { id: "fan1" } });
  for (const event of [dm, dm, comment, comment]) await handleEvent(event);
  assert.equal(sentDMs(calls).length, 2);
});

test("ignores echoes, deleted messages and images", async () => {
  const calls = mockFetch();
  await handleEvent(dmEvent({ mid: "m-echo", text: "price", is_echo: true }));
  await handleEvent(dmEvent({ mid: "m-deleted", text: "price", is_deleted: true }));
  await handleEvent(dmEvent({ mid: "m-image", attachments: [{ type: "image" }] }));
  assert.equal(calls.length, 0);
});
