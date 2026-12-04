import "./load-env";
import { indexOnce } from "../src/lib/indexer";

const intervalMs = Number(process.env.INDEXER_POLL_MS ?? 5000);
let stopping = false;

async function loop() {
  while (!stopping) {
    try {
      const result = await indexOnce();
      if (!result.skipped && result.processed > 0) {
        console.log(
          `[indexer] block ${result.latest} — ${result.processed} event(s)`
        );
      }
    } catch (error) {
      console.error("[indexer]", error instanceof Error ? error.message : error);
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
}

process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});

console.log(`[indexer] polling every ${intervalMs}ms`);
loop();
