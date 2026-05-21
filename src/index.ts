#!/usr/bin/env node
/**
 * cs-remote — bridge claude-squad-ts tmux sessions to agent-remote-daemon.
 *
 * Usage:
 *   cs-remote list                  list claudesquad_* tmux sessions
 *   cs-remote mirror <session>      attach the daemon to one (start the mirror)
 *   cs-remote watch <name>          tail the daemon's snapshot stream
 *   cs-remote send <name> <text>    send a one-shot text+Enter to a session
 *   cs-remote stop <name>           kill the daemon mirror and unset pipe-pane
 */

import { cmdList } from "./commands/list.js";
import { cmdMirror } from "./commands/mirror.js";
import { cmdWatch } from "./commands/watch.js";
import { cmdSend } from "./commands/send.js";
import { cmdStop } from "./commands/stop.js";

function usage(): never {
  console.log(`cs-remote — bridge claude-squad tmux sessions to agent-remote-daemon

Usage:
  cs-remote list [--json]
  cs-remote mirror <tmux-session> [--name <daemon-name>] [--cli-type claude|codex]
  cs-remote watch <name>
  cs-remote send <name> <text> [--no-enter]
  cs-remote stop <name> [--tmux <session>]
`);
  process.exit(1);
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const rest = argv.slice(1);

  if (!cmd || cmd === "-h" || cmd === "--help") usage();

  // Parse simple --key value flags
  function flag(name: string): string | undefined {
    const i = rest.indexOf(`--${name}`);
    if (i === -1) return undefined;
    return rest[i + 1];
  }
  function has(name: string): boolean {
    return rest.includes(`--${name}`);
  }
  function positional(): string[] {
    const out: string[] = [];
    for (let i = 0; i < rest.length; i++) {
      const v = rest[i]!;
      if (v.startsWith("--")) {
        // Skip flag + its value if the next token isn't another flag
        const next = rest[i + 1];
        if (next !== undefined && !next.startsWith("--")) i++;
        continue;
      }
      out.push(v);
    }
    return out;
  }

  try {
    switch (cmd) {
      case "list":
        await cmdList({ json: has("json") });
        break;
      case "mirror": {
        const pos = positional();
        if (!pos[0]) usage();
        const cliType = flag("cli-type");
        if (cliType && cliType !== "claude" && cliType !== "codex") {
          console.error("--cli-type must be 'claude' or 'codex'");
          process.exit(1);
        }
        await cmdMirror({
          session: pos[0]!,
          name: flag("name"),
          cliType: cliType as "claude" | "codex" | undefined,
        });
        break;
      }
      case "watch": {
        const pos = positional();
        if (!pos[0]) usage();
        await cmdWatch({ name: pos[0]! });
        break;
      }
      case "send": {
        const pos = positional();
        if (!pos[0] || !pos[1]) usage();
        await cmdSend({
          name: pos[0]!,
          text: pos.slice(1).join(" "),
          noEnter: has("no-enter"),
        });
        break;
      }
      case "stop": {
        const pos = positional();
        if (!pos[0]) usage();
        await cmdStop({ name: pos[0]!, tmux: flag("tmux") });
        break;
      }
      default:
        console.error(`Unknown command: ${cmd}`);
        usage();
    }
  } catch (err) {
    console.error("Error:", (err as Error).message);
    process.exit(1);
  }
}

main();
