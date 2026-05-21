/**
 * `cs-remote watch <name>` — debug helper that subscribes to a daemon's
 * snapshot stream and prints new blocks as they arrive. Useful for
 * verifying the mirror end-to-end without spinning up a real consumer.
 */

import { SessionReader } from "@agent-remote/sdk";

export async function cmdWatch(args: { name: string }): Promise<void> {
  const reader = new SessionReader(args.name);
  let prevBlockCount = 0;
  let prevStatus: string | null = null;
  let prevOptionId: string | undefined;

  console.log(`Watching ${args.name} (Ctrl-C to quit)…`);
  console.log();

  const ac = new AbortController();
  process.on("SIGINT", () => ac.abort());

  try {
    for await (const snap of reader.subscribe({ signal: ac.signal, intervalMs: 200 })) {
      // New blocks since last snapshot
      const newBlocks = snap.blocks.slice(prevBlockCount);
      for (const b of newBlocks) {
        const head = `[${b._type}]`;
        const body =
          (b as { content?: string }).content ??
          (b as { text?: string }).text ??
          (b as { title?: string }).title ??
          "";
        const streamingMark = (b as { is_streaming?: boolean }).is_streaming ? "⏳ " : "";
        const text = body.split("\n")[0]?.slice(0, 120) ?? "";
        console.log(`${head.padEnd(14)} ${streamingMark}${text}`);
      }
      prevBlockCount = snap.blocks.length;

      // Status line changes
      const statusText = snap.status_line?.action || snap.status_line?.text || null;
      if (statusText !== prevStatus) {
        if (statusText) console.log(`  status_line: ${statusText}`);
        prevStatus = statusText;
      }

      // Option block prompts
      const ob = snap.option_block;
      if (ob && ob.block_id !== prevOptionId) {
        console.log(`  ⌨  ${ob.sub_type === "permission" ? "🔐" : "🤔"} ${ob.question || ob.title || ""}`);
        for (const o of ob.options ?? []) {
          const sel = o.value === ob.selected_value ? "❯" : " ";
          console.log(`     ${sel} ${o.value}. ${o.label}`);
        }
        prevOptionId = ob.block_id;
      }
    }
  } catch (err) {
    if ((err as Error).message !== "aborted") throw err;
  }
  console.log("\nstopped.");
}
