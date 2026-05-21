/**
 * Thin wrappers around tmux for session discovery.
 *
 * We're looking for sessions created by claude-squad — they all share the
 * `claudesquad_` prefix.
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileP = promisify(execFile);

export const CLAUDE_SQUAD_PREFIX = "claudesquad_";

export interface TmuxSession {
  name: string;
  /** Foreground command in the pane (e.g. "claude", "codex"). */
  command?: string;
  /** "1" if any client has it attached, else "0". */
  attached: boolean;
  /** Seconds since the session was created. */
  ageSeconds?: number;
}

/** List all tmux sessions. */
export async function listSessions(): Promise<TmuxSession[]> {
  try {
    const { stdout } = await execFileP("tmux", [
      "list-sessions",
      "-F",
      "#{session_name}\t#{pane_current_command}\t#{session_attached}\t#{session_activity}",
    ]);
    const now = Math.floor(Date.now() / 1000);
    return stdout
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => {
        const [name, command, attached, activity] = line.split("\t");
        return {
          name: name ?? "",
          command,
          attached: attached === "1",
          ageSeconds: activity ? now - parseInt(activity, 10) : undefined,
        };
      });
  } catch {
    return [];
  }
}

/** Filter to claude-squad's own sessions. */
export async function listClaudeSquadSessions(): Promise<TmuxSession[]> {
  const all = await listSessions();
  return all.filter((s) => s.name.startsWith(CLAUDE_SQUAD_PREFIX));
}

export async function tmuxHasSession(name: string): Promise<boolean> {
  try {
    await execFileP("tmux", ["has-session", "-t", name]);
    return true;
  } catch {
    return false;
  }
}

/** Detect if a tmux session is being mirrored (has an active pipe-pane). */
export async function isMirrorActive(name: string): Promise<boolean> {
  // tmux exposes pipe-pane state per-pane via the pane_pipe format.
  try {
    const { stdout } = await execFileP("tmux", [
      "display-message",
      "-t",
      name,
      "-p",
      "#{pane_pipe}",
    ]);
    return stdout.trim() === "1";
  } catch {
    return false;
  }
}

/** Disable any active pipe-pane on a session (used when stopping a mirror). */
export async function stopPipePane(name: string): Promise<void> {
  await execFileP("tmux", ["pipe-pane", "-t", name]).catch(() => undefined);
}
