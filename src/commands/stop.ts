/**
 * `cs-remote stop <session>` — stop a daemon-side mirror and unset the
 * tmux pipe-pane so the source session is no longer being observed.
 */

import { SessionManager } from "@agent-remote/sdk";
import { stopPipePane, tmuxHasSession } from "../tmux.js";

export async function cmdStop(args: { name: string; tmux?: string }): Promise<void> {
  const sm = new SessionManager();
  if (sm.exists(args.name)) {
    await sm.kill(args.name);
    console.log(`✓ daemon session killed: ${args.name}`);
  } else {
    console.log(`(no daemon session matches ${args.name})`);
  }

  // Best-effort: unset tmux pipe-pane on the source.
  const tmuxTarget = args.tmux ?? args.name;
  if (await tmuxHasSession(tmuxTarget)) {
    await stopPipePane(tmuxTarget);
    console.log(`✓ tmux pipe-pane cleared on ${tmuxTarget}`);
  }
}
