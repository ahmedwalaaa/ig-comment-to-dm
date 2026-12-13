import { IG_API_VERSION } from "../config.js";

const BASE = `https://graph.instagram.com/${IG_API_VERSION}`;
const TIMEOUT_MS = 10_000;
const token = () => process.env.IG_ACCESS_TOKEN;
const igUserId = () => process.env.IG_USER_ID;

async function igPost(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token()}`,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`IG POST ${path} failed: ${res.status} ${JSON.stringify(data)}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

async function igGet(path) {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${BASE}${path}${sep}access_token=${token()}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`IG GET ${path} failed: ${res.status} ${JSON.stringify(data)}`);
  }
  return data;
}

/** Private reply (DM) to a commenter, with a link button. Falls back to plain text. */
export async function sendPrivateReply(commentId, text, buttonTitle, buttonUrl) {
  const recipient = { comment_id: commentId };
  if (buttonUrl) {
    try {
      return await igPost(`/${igUserId()}/messages`, {
        recipient,
        message: {
          attachment: {
            type: "template",
            payload: {
              template_type: "button",
              text,
              buttons: [{ type: "web_url", url: buttonUrl, title: buttonTitle || "Open" }],
            },
          },
        },
      });
    } catch (err) {
      if (!err.status) throw err; // no answer from Instagram: it may have been sent, so do not send again
      console.warn("Button DM failed, falling back to text:", err.message);
      return igPost(`/${igUserId()}/messages`, {
        recipient,
        message: { text: `${text}\n\n${buttonUrl}` },
      });
    }
  }
  return igPost(`/${igUserId()}/messages`, { recipient, message: { text } });
}

/** The account the access token belongs to. Throws when the token is wrong or expired. */
export function getAccount() {
  return igGet("/me?fields=user_id,username");
}

/** Public reply under a comment. */
export function replyToComment(commentId, message) {
  return igPost(`/${commentId}/replies`, { message });
}

/** Instagram refuses message text over 1000 bytes. Arabic letters take 2 bytes each, most emoji 4. */
export const MAX_DM_BYTES = 1000;

/** Split text into parts that fit in one DM, at a line break or space when there is one. */
export function splitMessage(text, max = MAX_DM_BYTES) {
  const parts = [];
  let rest = text.trim();
  while (Buffer.byteLength(rest) > max) {
    let end = 0;
    let bytes = 0;
    for (const ch of rest) {
      bytes += Buffer.byteLength(ch);
      if (bytes > max) break;
      end += ch.length;
    }
    const head = rest.slice(0, end);
    const breakAt = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(" "));
    if (breakAt > 0) end = breakAt;
    parts.push(rest.slice(0, end).trim());
    rest = rest.slice(end).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

/** Normal DM (only works within 24h after the user messaged you). Long text goes out as several DMs. */
export async function sendDM(userId, text) {
  for (const part of splitMessage(text)) {
    await igPost(`/${igUserId()}/messages`, {
      recipient: { id: userId },
      message: { text: part },
    });
  }
}

/** Recent messages with this user, oldest first, as {role, content} turns. */
export async function getConversationHistory(userId, limit = 10) {
  try {
    const data = await igGet(
      `/${igUserId()}/conversations?platform=instagram&user_id=${userId}` +
        `&fields=messages.limit(${limit}){message,from,created_time}`
    );
    const msgs = data?.data?.[0]?.messages?.data || [];
    return msgs
      .filter((m) => m.message)
      .reverse()
      .map((m) => ({
        role: m.from?.id === igUserId() ? "assistant" : "user",
        content: m.message,
      }));
  } catch (err) {
    console.warn("Could not load history:", err.message);
    return [];
  }
}
