import crypto from "node:crypto";
import { waitUntil } from "@vercel/functions";
import { getSettings } from "../lib/sheet.js";
import { firstTime } from "../lib/seen.js";
import { wordMatch } from "../lib/match.js";
import {
  sendPrivateReply,
  replyToComment,
  sendDM,
  getConversationHistory,
} from "../lib/instagram.js";

// ---------- GET: Meta webhook verification ----------
export function GET(request) {
  const url = new URL(request.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");

  if (mode === "subscribe" && token === process.env.VERIFY_TOKEN) {
    return new Response(challenge, { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// ---------- POST: incoming events ----------
export async function POST(request) {
  const raw = await request.text();

  if (!validSignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("Invalid signature", { status: 401 });
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response("Bad JSON", { status: 400 });
  }

  // Answer Meta fast, keep working in the background.
  waitUntil(handleEvent(body).catch((e) => console.error("Handler error:", e)));
  return new Response("EVENT_RECEIVED", { status: 200 });
}

function validSignature(raw, header) {
  const secret = process.env.APP_SECRET;
  if (!secret) {
    if (!process.env.VERCEL) return true; // allow local testing without a secret
    console.error("APP_SECRET is not set, so every event is rejected. Add it in Vercel and redeploy.");
    return false;
  }
  if (!header) return false;
  const expected =
    "sha256=" + crypto.createHmac("sha256", secret).update(raw).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(header);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function handleEvent(body) {
  if (body.object !== "instagram") return;
  const myId = process.env.IG_USER_ID;

  for (const entry of body.entry || []) {
    // Comments on posts / reels
    for (const change of entry.changes || []) {
      if (change.field === "comments") await safely("Comment", () => onComment(change.value, myId));
    }
    // DMs
    for (const event of entry.messaging || []) {
      await safely("Message", () => onMessage(event, myId));
    }
  }
}

/** Meta sends events in batches: one that fails must not stop the others. */
async function safely(what, run) {
  try {
    await run();
  } catch (err) {
    console.error(`${what} failed:`, err.message);
  }
}

async function onComment(c, myId) {
  if (!c?.id || c.from?.id === myId) return; // ignore our own replies
  if (c.parent_id) return; // ignore replies inside threads
  if (!firstTime(c.id)) return;

  const text = (c.text || "").toLowerCase();
  const mediaId = c.media?.id;

  const { triggers } = await getSettings();
  const trigger = triggers.find(
    (t) =>
      (!t.mediaIds?.length || t.mediaIds.includes(mediaId)) &&
      t.keywords.some((k) => wordMatch(text, k.toLowerCase()))
  );
  if (!trigger) return;

  console.log(`Keyword hit from @${c.from?.username} on ${mediaId}`);
  await sendPrivateReply(c.id, trigger.dmText, trigger.buttonTitle, trigger.buttonUrl);

  if (trigger.publicReplies?.length) {
    const pick =
      trigger.publicReplies[Math.floor(Math.random() * trigger.publicReplies.length)];
    await replyToComment(c.id, pick).catch((e) =>
      console.warn("Public reply failed:", e.message)
    );
  }
}

async function onMessage(event, myId) {
  const msg = event.message;
  const senderId = event.sender?.id;
  if (!msg || !senderId) return;
  if (msg.is_echo || senderId === myId) return; // our own outgoing messages
  if (msg.is_deleted || msg.is_unsupported) return;
  if (!msg.text) return; // skip images, stickers, reactions
  if (!firstTime(msg.mid)) return;

  const { replies, defaultReply } = await getSettings();
  const text = msg.text.toLowerCase();
  const rule = replies.find((r) =>
    r.keywords.some((k) => text.includes(k.toLowerCase()))
  );

  if (rule) {
    await sendDM(senderId, rule.reply);
    return;
  }

  if (!defaultReply) return; // stay silent, you answer yourself

  // Send the default only once in a row: skip if our last message was already it.
  const history = await getConversationHistory(senderId);
  const lastOurs = [...history].reverse().find((m) => m.role === "assistant");
  if (lastOurs?.content === defaultReply) return;

  await sendDM(senderId, defaultReply);
}
