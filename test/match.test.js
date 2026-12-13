import { test } from "node:test";
import assert from "node:assert/strict";
import { containsKeyword, wordMatch } from "../lib/match.js";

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

test("matches an Arabic keyword with the, and, with or for joined to it", () => {
  for (const text of ["السعر كام", "والسعر؟", "بالسعر ده", "للسعر"]) {
    assert.equal(wordMatch(text, "سعر"), true, text);
  }
  assert.equal(wordMatch("مسعر", "سعر"), false);
});

test("matches Arabic however it is typed", () => {
  assert.equal(wordMatch("اسعار", "أسعار"), true);
  assert.equal(wordMatch("القائمه", "قائمة"), true);
  assert.equal(wordMatch("سِعْر", "سعر"), true);
  assert.equal(wordMatch("سعـــر", "سعر"), true);
});

test("containsKeyword also finds a keyword inside a longer word", () => {
  assert.equal(containsKeyword("What are your PRICES?", "price"), true);
  assert.equal(containsKeyword("سعرها كام", "سعر"), true);
  assert.equal(containsKeyword("hello", "price"), false);
});

test("ignores capital letters", () => {
  assert.equal(wordMatch("Audit", "AUDIT"), true);
});

test("treats regex characters in keywords literally", () => {
  assert.equal(wordMatch("price is $5 ok", "$5"), true);
  assert.equal(wordMatch("a.b", "a+b"), false);
});
