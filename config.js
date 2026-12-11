// ============================================================
//  BACKUP SETTINGS.
//  If you set up the Google Sheet (see README), the sheet is used
//  and this file is ignored. This file is only used when the sheet
//  is not set up, or if Google is unreachable before the first read.
// ============================================================

export const TRIGGERS = [
  {
    keywords: ["AUDIT"],
    mediaIds: [],
    dmText:
      "Hey! 👋 Happy to do a free audit of your store. Send me your website link and I'll tell you the top 3 things stopping your sales.",
    buttonTitle: null,
    buttonUrl: null,
    publicReplies: ["Check your DMs 📩"],
  },
];

// ============================================================
//  FIXED DM REPLIES (free, no AI)
//  When someone replies to your DM, the bot checks these in order.
//  First rule whose keyword appears in their message wins.
// ============================================================
export const DM_REPLIES = [
  {
    keywords: ["price", "cost", "how much"],
    reply: "Every project is different 🙏 Tell me what you need and I'll give you an exact quote.",
  },
];

// Sent when no rule above matches. Set to null to stay silent and answer yourself.
export const DEFAULT_DM_REPLY =
  "Got it, thank you! 🙏 I'll review it and get back to you within 24 hours.";

export const IG_API_VERSION = process.env.IG_API_VERSION || "v25.0";
