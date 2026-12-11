import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "../lib/sheet.js";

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
