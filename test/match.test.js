import { test } from "node:test";
import assert from "node:assert/strict";
import { wordMatch } from "../lib/match.js";

test("matches a keyword on its own", () => {
  assert.equal(wordMatch("audit", "audit"), true);
});

test("matches a keyword inside a sentence with punctuation and emoji", () => {
  assert.equal(wordMatch("audit please! 🙏", "audit"), true);
  assert.equal(wordMatch("can i get an audit?", "audit"), true);
});

test("does not match a keyword inside another word", () => {
  assert.equal(wordMatch("auditorium", "audit"), false);
  assert.equal(wordMatch("preaudit", "audit"), false);
});

test("matches non-Latin keywords as whole words", () => {
  assert.equal(wordMatch("عايز سعر المنتج", "سعر"), true);
  assert.equal(wordMatch("سعرها", "سعر"), false);
});

test("treats regex characters in keywords literally", () => {
  assert.equal(wordMatch("price is $5 ok", "$5"), true);
  assert.equal(wordMatch("a.b", "a+b"), false);
});
