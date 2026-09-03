import { fileURLToPath } from "node:url";
import { renderCommand } from "./work-time-core.mjs";
import { autoAccumulate, readLedger } from "./work-time-sync.mjs";

const ledgerPath = fileURLToPath(new URL("../docs/work-time-ledger.json", import.meta.url));
const projectRoot = fileURLToPath(new URL("..", import.meta.url));
try {
  const args = process.argv.slice(2);
  if (["sync", "auto-accumulate"].includes(args[0])) {
    if (!(args.length === 1 || (args[0] === "sync" && args.length === 2 && args[1] === "--dry-run"))) throw new Error("Invalid accumulation options");
    const dryRun = args[1] === "--dry-run";
    const result = await autoAccumulate({ ledgerPath, projectRoot, dryRun });
    console.log(`CEEBOS TV – WORK TIME ${dryRun ? "DRY-RUN (no writes; projected totals)" : "ACCUMULATION"}`);
    console.log(`Nye runs: ${result.added.length}; Work-runs: ${result.data.totals.work.count}; sekunder: ${result.data.totals.work.seconds}`);
    console.log(`UNCERTAIN – NOT INCLUDED: ${result.discovery.uncertain}`);
    console.log(`NOT RECORDED – AUTHORITATIVE DURATION NOT AVAILABLE: ${result.discovery.missingAuthority}`);
    console.log(`Aktive: ${result.discovery.active}; afbrudte: ${result.discovery.aborted}; delvis loghale: ${result.discovery.partial}; ekskluderede sessioner: ${result.discovery.excludedSessions}`);
    console.log("Integrity: PASS");
  } else console.log(renderCommand(await readLedger(ledgerPath), args));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
