// Loads triggers and DM replies from a Google Sheet (published as CSV).
// Falls back to config.js if the sheet is not set up or can't be read.

import {
  TRIGGERS as CONFIG_TRIGGERS,
  DM_REPLIES as CONFIG_REPLIES,
  DEFAULT_DM_REPLY as CONFIG_DEFAULT,
} from "../config.js";

const CACHE_MS = 60 * 1000; // re-read the sheet at most once a minute
let cache = null;
let cachedAt = 0;

/** @returns {Promise<{triggers: any[], replies: any[], defaultReply: string|null}>} */
export async function getSettings() {
  if (cache && Date.now() - cachedAt < CACHE_MS) return cache;

  const fallback = {
    triggers: CONFIG_TRIGGERS,
    replies: CONFIG_REPLIES,
    defaultReply: CONFIG_DEFAULT,
  };

  if (!process.env.SHEET_TRIGGERS_CSV_URL) return fallback;

  try {
    cache = await loadSheet();
    cachedAt = Date.now();
    return cache;
  } catch (err) {
    console.error("Sheet read failed, using last good copy or config.js:", err.message);
    return cache || fallback;
  }
}

/** Read both tabs now. Throws when a link is wrong, a tab is not published or a column is missing. */
export async function loadSheet() {
  const triggersUrl = process.env.SHEET_TRIGGERS_CSV_URL;
  const repliesUrl = process.env.SHEET_REPLIES_CSV_URL;
  const [tRows, rRows] = await Promise.all([
    fetchCsv(triggersUrl, "Triggers", ["keywords", "dm_text"]),
    repliesUrl ? fetchCsv(repliesUrl, "Replies", ["keywords", "reply"]) : Promise.resolve([]),
  ]);

  const triggers = tRows
    .filter((r) => !isOff(r.active))
    .map((r) => ({
      keywords: splitList(r.keywords, ","),
      dmText: r.dm_text || "",
      buttonTitle: r.button_title || null,
      buttonUrl: r.button_url || null,
      publicReplies: splitList(r.public_replies, "|"),
      mediaIds: splitList(r.media_ids, ","),
    }))
    .filter((t) => t.keywords.length && t.dmText);

  let defaultReply = null;
  const replies = [];
  for (const r of rRows) {
    if (isOff(r.active)) continue;
    const keywords = splitList(r.keywords, ",");
    if (!keywords.length || !r.reply) continue;
    if (keywords.length === 1 && keywords[0].toUpperCase() === "DEFAULT") {
      defaultReply = r.reply;
    } else {
      replies.push({ keywords, reply: r.reply });
    }
  }

  return { triggers, replies, defaultReply };
}

// Rows with active = "no" / "off" / "false" / "0" are skipped.
function isOff(v) {
  return ["no", "off", "false", "0", "لا"].includes(String(v ?? "").trim().toLowerCase());
}

function splitList(v, sep) {
  return String(v ?? "")
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
}

async function fetchCsv(url, tab, required) {
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`CSV ${res.status} from ${url}`);
  const text = await res.text();
  if (text.trimStart().startsWith("<")) {
    throw new Error("Got a web page instead of CSV. Is the sheet published as CSV?");
  }
  const rows = parseCsv(text);
  const headers = (rows[0] ?? []).map(headerName);
  const missing = required.filter((name) => !headers.includes(name));
  if (missing.length) {
    throw new Error(`The ${tab} tab has no "${missing.join('" or "')}" column. Check row 1 and that the right tab is published.`);
  }
  return toObjects(rows);
}

const headerName = (h) => h.trim().toLowerCase().replace(/\s+/g, "_");

/** Turn rows into objects keyed by the header row (lowercase, spaces → _). */
function toObjects(rows) {
  if (!rows.length) return [];
  const headers = rows[0].map(headerName);
  return rows
    .slice(1)
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? "").trim()])));
}

/** Small RFC 4180 CSV parser: handles quotes, commas and line breaks inside cells. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** For tests. */
export function clearCache() {
  cache = null;
  cachedAt = 0;
}
