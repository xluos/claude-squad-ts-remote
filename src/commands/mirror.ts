/**
 * `cs-remote mirror <session>` — attach the agent-remote-daemon to a
 * running claude-squad tmux session so it can be observed (and driven)
 * from any consumer of the daemon's snapshot stream (Feishu, custom TUIs,
 * web dashboards).
 *
 * Detects the CLI type (claude vs codex) from the pane's current command,
 * spawns the daemon in mirror mode, then prints the socket / mq paths.
 */

import { SessionManager } from "@agent-remote/sdk";
import { tmuxHasSession, listClaudeSquadSessions } from "../tmux.js";

function inferCliType(command?: string): "claude" | "codex" {
  if (!command) return "claude";
  const c = command.toLowerCase();
  if (c.includes("codex")) return "codex";
  return "claude";
}

export async function cmdMirror(args: {
  session: string;
  name?: string;
  cliType?: "claude" | "codex";
}): Promise<void> {
  const target = args.session;

  if (!(await tmuxHasSession(target))) {
    console.error(`tmux session not found: ${target}`);
    console.error("(run `cs-remote list` to see available sessions)");
    process.exit(1);
  }

  // Auto-detect cli type if not specified
  let cliType = args.cliType;
  if (!cliType) {
    const all = await listClaudeSquadSessions();
    const found = all.find((s) => s.name === target);
    cliType = inferCliType(found?.command);
  }

  const sm = new SessionManager();
  if (sm.exists(args.name ?? target)) {
    console.error(`daemon session already exists: ${args.name ?? target}`);
    console.error(`(stop it first with: cs-remote stop ${args.name ?? target})`);
    process.exit(1);
  }

  console.log(`Mirroring ${target} → daemon (cli=${cliType})…`);
  const name = await sm.mirror(target, { name: args.name, cliType });
  const paths = await sm.paths(name);

  console.log();
  console.log(`✓ Mirror is live.`);
  console.log(`  tmux target   : ${target}`);
  console.log(`  daemon session: ${name}`);
  console.log(`  socket        : ${paths.socket}`);
  console.log(`  mq snapshot   : ${paths.mq}`);
  console.log();
  console.log(`Consumer-side usage:`);
  console.log(`  TS  : new SessionReader("${name}").subscribe()`);
  console.log(`  Stop: cs-remote stop ${name}`);
}
