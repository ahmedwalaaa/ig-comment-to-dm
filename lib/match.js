/**
 * Puts text in one plain form before comparing: lowercase, and for Arabic the same letters
 * however people type them (أ إ آ → ا, ة → ه, ى → ي), without vowel marks or stretching (سعـــر).
 */
export function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");
}

// Arabic joins "the", "and", "with" and "for" to the next word: السعر, والسعر, بالسعر, للسعر.
const ARABIC_PREFIX = "(?:[وف]?(?:[بك]?ال|لل))?";

/**
 * True when `keyword` appears in `text` as a whole word (not inside another word).
 * Uses Unicode letter/number classes, so it works for Arabic and other scripts.
 */
export function wordMatch(text, keyword) {
  const word = normalize(keyword);
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const prefix = /^\p{Script=Arabic}/u.test(word) ? ARABIC_PREFIX : "";
  return new RegExp(`(^|[^\\p{L}\\p{N}])${prefix}${escaped}($|[^\\p{L}\\p{N}])`, "u").test(normalize(text));
}

/** True when `keyword` appears anywhere in `text`. Looser than wordMatch: "price" also matches "prices". */
export function containsKeyword(text, keyword) {
  return normalize(text).includes(normalize(keyword));
}
