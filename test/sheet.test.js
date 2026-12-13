import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { clearCache, getSettings, parseCsv } from "../lib/sheet.js";
import { TRIGGERS } from "../config.js";
import { mockFetch, setEnv } from "../test-support/helpers.js";

beforeEach(() => {
  setEnv();
  clearCache();
});

/** Point the bot at a pretend sheet. */
function useSheet(triggers, replies) {
  process.env.SHEET_TRIGGERS_CSV_URL = "https://sheet.test/triggers";
  process.env.SHEET_REPLIES_CSV_URL = "https://sheet.test/replies";
  return mockFetch((url) => new Response(url.endsWith("triggers") ? triggers : replies));
}

test("parses simple rows", () => {
  assert.deepEqual(parseCsv("a,b\n1,2"), [
    ["a", "b"],
    ["1", "2"],
  ]);
});

test("handles quoted cells with commas, quotes and line breaks", () => {
  const csv = 'keywords,reply\n"price, cost","She said ""hi""\nthen left"';
  assert.deepEqual(parseCsv(csv), [
    ["keywords", "reply"],
    ["price, cost", 'She said "hi"\nthen left'],
  ]);
});

test("handles Windows line endings and a UTF-8 BOM", () => {
  assert.deepEqual(parseCsv("﻿a,b\r\n1,2\r\n"), [
    ["a", "b"],
    ["1", "2"],
  ]);
});

test("keeps empty cells", () => {
  assert.deepEqual(parseCsv("a,,c"), [["a", "", "c"]]);
});

test("reads triggers and replies, skipping paused rows", async () => {
  useSheet(
    "Active,Keywords,DM Text,Public Replies\nyes,\"audit, review\",Hi!,One|Two\nno,old,Paused,",
    "active,keywords,reply\nyes,price,It depends\nyes,DEFAULT,Thanks!"
  );
  const { triggers, replies, defaultReply } = await getSettings();
  assert.equal(triggers.length, 1);
  assert.deepEqual(triggers[0].keywords, ["audit", "review"]);
  assert.deepEqual(triggers[0].publicReplies, ["One", "Two"]);
  assert.deepEqual(replies, [{ keywords: ["price"], reply: "It depends" }]);
  assert.equal(defaultReply, "Thanks!");
});

test("reads the sheet once, then uses the saved copy", async () => {
  const calls = useSheet("keywords,dm_text\naudit,Hi!", "keywords,reply\n");
  await getSettings();
  await getSettings();
  assert.equal(calls.length, 2); // one per tab
});

test("a renamed column is reported by name instead of silently stopping the bot", async (t) => {
  const error = t.mock.method(console, "error", () => {});
  useSheet("keywords,message\naudit,Hi!", "keywords,reply\n");
  assert.equal((await getSettings()).triggers, TRIGGERS); // config.js takes over
  assert.match(error.mock.calls[0].arguments.join(" "), /Triggers tab has no "dm_text" column/);
});
