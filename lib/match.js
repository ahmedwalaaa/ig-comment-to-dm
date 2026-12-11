/**
 * True when `keyword` appears in `text` as a whole word (not inside another word).
 * Uses Unicode letter/number classes, so it works for Arabic and other scripts.
 * Both arguments should already be lowercased.
 */
export function wordMatch(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}($|[^\\p{L}\\p{N}])`, "u").test(text);
}
