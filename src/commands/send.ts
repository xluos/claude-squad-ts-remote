/**
 * `cs-remote send <name> <text>` — send a one-shot text + Enter to a
 * mirrored session, for quick from-the-couch testing.
 */

import { SessionWriter } from "@agent-remote/sdk";

export async function cmdSend(args: {
  name: string;
  text: string;
  noEnter?: boolean;
}): Promise<void> {
  const w = new SessionWriter(args.name);
  await w.sendText(args.text);
  if (!args.noEnter) await w.sendEnter();
  w.close();
  console.log(`✓ sent ${args.text.length} chars to ${args.name}`);
}
