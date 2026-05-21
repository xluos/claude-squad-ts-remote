/**
 * `cs-remote list` — list claude-squad tmux sessions and mark which are
 * currently mirrored to the daemon.
 */

import { SessionManager } from "@agent-remote/sdk";
import { listClaudeSquadSessions, isMirrorActive } from "../tmux.js";

export async function cmdList(args: { json?: boolean }): Promise<void> {
  const [tmuxSessions, daemonSessions] = await Promise.all([
    listClaudeSquadSessions(),
    new SessionManager().list().catch(() => []),
  ]);

  const daemonByName = new Map(daemonSessions.map((s) => [s.name, s]));

  const rows = await Promise.all(
    tmuxSessions.map(async (t) => ({
      tmux_session: t.name,
      command: t.command ?? "",
      attached: t.attached,
      mirrored: await isMirrorActive(t.name),
      daemon_pid: daemonByName.get(t.name)?.pid ?? null,
    })),
  );

  if (args.json) {
    console.log(JSON.stringify(rows, null, 2));
    return;
  }

  if (rows.length === 0) {
    console.log("No claudesquad_* tmux sessions found.");
    console.log("(start one with `cs` from the claude-squad-ts TUI)");
    return;
  }

  const namePad = Math.max(...rows.map((r) => r.tmux_session.length), 16);
  console.log(
    "TMUX SESSION".padEnd(namePad) +
      "  CMD       " +
      "ATTACHED  " +
      "MIRRORED  " +
      "DAEMON PID",
  );
  console.log("-".repeat(namePad + 42));
  for (const r of rows) {
    console.log(
      r.tmux_session.padEnd(namePad) +
        "  " +
        (r.command || "?").padEnd(10) +
        (r.attached ? "yes     " : "no      ") +
        "  " +
        (r.mirrored ? "yes     " : "no      ") +
        "  " +
        (r.daemon_pid ?? "-"),
    );
  }
  console.log();
  console.log(`${rows.length} session${rows.length === 1 ? "" : "s"}`);
}
