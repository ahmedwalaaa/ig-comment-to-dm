import { getAccount, MAX_DM_BYTES } from "./instagram.js";
import { loadSheet } from "./sheet.js";

const REQUIRED = ["IG_ACCESS_TOKEN", "IG_USER_ID", "APP_SECRET", "VERIFY_TOKEN"];

/** Look for setup mistakes. Sends nothing to anyone. @returns {Promise<{ok: boolean, text: string}[]>} */
export async function checkSetup() {
  const results = [];
  const add = (ok, text) => results.push({ ok, text });

  for (const name of REQUIRED) {
    const set = Boolean(process.env[name]);
    add(set, set ? `${name} is set` : `${name} is missing`);
  }

  if (process.env.IG_ACCESS_TOKEN) {
    try {
      const { user_id: id, username } = await getAccount();
      add(true, `The access token works for @${username}`);
      if (process.env.IG_USER_ID && String(id) !== process.env.IG_USER_ID) {
        add(false, `IG_USER_ID should be ${id}, the account this token belongs to`);
      }
    } catch (err) {
      add(false, `The access token was refused. It may have expired (they last 60 days). ${err.message}`);
    }
  }

  if (!process.env.SHEET_TRIGGERS_CSV_URL) {
    add(true, "No sheet link is set, so the bot uses config.js");
    return results;
  }
  try {
    const { triggers, replies } = await loadSheet();
    add(triggers.length > 0, `The sheet has ${triggers.length} active trigger(s) and ${replies.length} reply rule(s)`);
    for (const t of triggers) {
      const row = `Trigger "${t.keywords.join(", ")}"`;
      if (Buffer.byteLength(t.dmText) > MAX_DM_BYTES) {
        add(false, `${row}: dm_text is too long for Instagram (${Buffer.byteLength(t.dmText)} of ${MAX_DM_BYTES} bytes)`);
      }
      if (t.buttonUrl && !/^https?:\/\//.test(t.buttonUrl)) {
        add(false, `${row}: button_url must start with https://`);
      }
    }
  } catch (err) {
    add(false, `The sheet could not be read. ${err.message}`);
  }
  return results;
}
