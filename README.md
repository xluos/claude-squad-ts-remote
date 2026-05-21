# claude-squad-ts-remote · ARCHIVED

> ⚠️ **This project is archived.** It has been superseded by a simpler approach: the **program-replacement mode** in [`agent-remote-core`](https://github.com/xluos/agent-remote-core).
>
> Instead of running a separate mirror daemon (what this CLI did), you configure claude-squad-ts to use `agent-remote-core serve --foreground` as its program. The daemon runs inside claude-squad's own tmux pane, with PTY bytes piped to both pyte (for snapshot publishing) and stdout (for claude-squad's preview tab). Same end result, fewer moving parts.
>
> ```bash
> # claude-squad's config (~/.claude-squad/config.json):
> "default_program": "agent-remote-core serve --foreground"
> ```
>
> The `cs-remote mirror` workflow this repo provided no longer has a reason to exist — the bridge is now zero-cost. The code below is kept for reference only.

---

Bridge a [claude-squad-ts](https://github.com/xluos/claude-squad-ts) tmux session to the [agent-remote-core](https://github.com/xluos/agent-remote-core) so it can be observed and driven from any consumer of the daemon's snapshot stream — Feishu cards, custom dashboards, mobile dashboards, anything that reads ClaudeWindow snapshots.

## What it solves

You're working in claude-squad locally; you leave your laptop. You want to keep an eye on what the agent is doing — and reply to it — from your phone (Feishu / Slack / chat-bot bridge of choice).

This tool flips one switch: `cs-remote mirror <session>` attaches the daemon to your claude-squad tmux session via `tmux pipe-pane`. From that point on the session has a live `ClaudeWindow` snapshot, a Unix socket, and a SharedMemory snapshot file — all the things any front-end built on `@agent-remote/sdk` already knows how to read.

Zero modification to claude-squad. Pure observer + writer; the source session keeps running exactly as before.

```
   ┌──────────────────────────────────────┐
   │ claude-squad-ts                       │  ← zero changes
   │   tmux session: claudesquad_a1b2c3    │
   └──────────────────────────────────────┘
            │                    ▲
   tmux pipe-pane -o             │ tmux send-keys
            ▼                    │
   ┌──────────────────────────────────────┐
   │ agent-remote-core (mirror mode)     │
   │   parses byte stream → ClaudeWindow   │
   └──────────────────────────────────────┘
            │
            ▼
   ┌──────────────────────────────────────┐
   │ any consumer of @agent-remote/sdk     │
   │   (Feishu bridge, dashboard, agentara) │
   └──────────────────────────────────────┘
```

## Install

```bash
# Daemon
pip install agent-remote-core

# This CLI
bun add -g claude-squad-ts-remote
# or run from source: bun run src/index.ts
```

Requires Bun ≥ 1.2 (or Node ≥ 20) and tmux.

## Usage

```bash
# 1. See which claude-squad sessions exist + which are already mirrored
cs-remote list

# 2. Start mirroring one
cs-remote mirror claudesquad_a1b2c3

# 3. Verify by tailing snapshots (debug)
cs-remote watch claudesquad_a1b2c3

# 4. Send a one-shot text from the command line (smoke test)
cs-remote send claudesquad_a1b2c3 "look at the diff"

# 5. Tear down when you don't need the bridge any more
cs-remote stop claudesquad_a1b2c3
```

Now any consumer talking to `agent-remote-core` (e.g. a Feishu bridge subscribed to the daemon's mq files) will see the mirror as just another active session.

## CLI reference

| Command | Description |
|---|---|
| `cs-remote list [--json]` | List `claudesquad_*` tmux sessions and which are mirrored |
| `cs-remote mirror <tmux-session> [--name N] [--cli-type T]` | Start a daemon mirror |
| `cs-remote watch <name>` | Tail the snapshot stream (debug) |
| `cs-remote send <name> <text> [--no-enter]` | Send text + Enter to a mirrored session |
| `cs-remote stop <name> [--tmux T]` | Kill daemon + clear pipe-pane |

## How it works under the hood

`tmux pipe-pane -o` is the magic. It copies the byte stream that the program inside the pane is writing to its PTY — **not** the rendered text. So blink attributes (`\x1b[5m`), cursor moves, and every other ANSI escape arrive intact. The daemon feeds this stream into pyte exactly like a real PTY's bytes, and its existing parser (Claude or Codex) reverse-parses the structured ClaudeWindow.

For writes, we use `tmux send-keys -l` to inject raw bytes into the source pane. Arrow keys, Enter, Esc — all the same as if the user typed them.

## Limitations

- One mirror at a time per source tmux session (it's just `pipe-pane`).
- The daemon's parser only covers Claude Code and Codex; mirroring an `aider` or `gemini-cli` session will produce a degraded snapshot (raw output but no structured blocks).
- Input conflicts (user typing locally **at the same time** as remote input arriving) follow last-write-wins. In practice you're not at the laptop when using remote input, so this is rarely an issue.

## License

MIT
