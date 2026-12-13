// npm run check: reads .env and looks for setup mistakes. Sends nothing to anyone.
import { checkSetup } from "../lib/check.js";

const results = await checkSetup();
for (const { ok, text } of results) console.log(`${ok ? "OK  " : "FIX "} ${text}`);

const problems = results.filter((r) => !r.ok).length;
console.log(problems ? `\n${problems} thing(s) to fix.` : "\nEverything looks ready.");
process.exitCode = problems ? 1 : 0;
