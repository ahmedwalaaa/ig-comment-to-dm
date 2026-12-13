import { test } from "node:test";
import assert from "node:assert/strict";
import { firstTime } from "../lib/seen.js";

test("recognises a repeated id", () => {
  assert.equal(firstTime("a"), true);
  assert.equal(firstTime("a"), false);
  assert.equal(firstTime("b"), true);
});

test("events without an id are never treated as repeats", () => {
  assert.equal(firstTime(undefined), true);
  assert.equal(firstTime(undefined), true);
});

test("forgets the oldest ids so memory stays small", () => {
  firstTime("oldest");
  for (let i = 0; i < 1000; i++) firstTime(`id-${i}`);
  assert.equal(firstTime("id-999"), false);
  assert.equal(firstTime("oldest"), true);
});
