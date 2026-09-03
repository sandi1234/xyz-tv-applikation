// Synthetic adaptations of main's empty/report/discovery/reconciliation fixtures.
import assert from "node:assert/strict";
import { appendFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { emptyLedger, formatReportTimestamp, reconcile, renderCommand, totalsFor, validateLedger } from "./work-time-core.mjs";
import { atomicReconcile, autoAccumulate, discoverCompletedWorkRuns, readLedger } from "./work-time-sync.mjs";

const time = "2026-09-03T07:23:39.000Z";
const run = (id = "turn-1", durationMs = 1500) => ({ source: "WORK", sessionId: "session-tv", turnId: id, durationMs, seconds: Math.round(durationMs / 1000), completedAt: time, phase: "TV.Setup", category: "IMPLEMENTATION" });
const event = (type, payload) => JSON.stringify({ timestamp: time, type, payload });
const meta = (cwd, extra = {}) => event("session_meta", { id: "session-tv", cwd, ...extra });
const start = (id) => event("event_msg", { type: "task_started", turn_id: id });
const context = (cwd, id) => event("turn_context", { cwd, turn_id: id });
const complete = (id, duration = 1500, extra = {}) => event("event_msg", { type: "task_complete", turn_id: id, duration_ms: duration, completed_at: Date.parse(time) / 1000, last_agent_message: "Done\nWork Time: TV.Setup / IMPLEMENTATION", ...extra });
async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), "ceebos-tv-work-time-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const projectRoot = join(root, "repo");
  const sessionsRoot = join(root, "sessions");
  await mkdir(projectRoot); await mkdir(sessionsRoot);
  const ledgerPath = join(projectRoot, "ledger.json");
  const historyPath = join(sessionsRoot, "history.jsonl");
  await writeFile(ledgerPath, `${JSON.stringify(emptyLedger())}\n`);
  const writeEvents = (events) => writeFile(historyPath, `${events.join("\n")}\n`);
  return { projectRoot, sessionsRoot, ledgerPath, historyPath, writeEvents };
}

test("empty TV ledger and standard report start at zero without NaN", () => {
  const output = renderCommand(emptyLedger(), [], new Date(2026, 0, 2, 3, 4));
  assert.match(output, /CEEBOS TV – DOKUMENTERET UDVIKLINGSINDSATS/);
  assert.match(output, /Work:\s+00:00:00\s+0 runs/);
  assert.match(output, /ChatGPT:\s+00:00:00\s+0 entries/);
  assert.match(output, /02\/01\/2026/); assert.match(output, /03:04/);
  assert.doesNotMatch(output, /NaN|Infinity/);
});
test("first completed run, rounded seconds, duplicate idempotency and conflict rejection", () => {
  const one = reconcile(emptyLedger(), [run()]);
  assert.equal(one.data.totals.work.seconds, 2);
  assert.equal(one.data.totals.work.count, 1);
  assert.equal(reconcile(one.data, [run()]).added.length, 0);
  assert.equal(reconcile(emptyLedger(), [run(), run()]).added.length, 1);
  assert.throws(() => reconcile(one.data, [run("turn-1", 1700)]), /conflicting duplicate/);
});
test("three sequential runs automatically accumulate on following invocations", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot)]);
  for (let i = 1; i <= 3; i++) {
    await appendFile(f.historyPath, `${[start(`turn-${i}`), context(f.projectRoot, `turn-${i}`), complete(`turn-${i}`, i * 1000)].join("\n")}\n`);
    const result = await autoAccumulate(f);
    assert.equal(result.added.length, 1);
    assert.equal(result.data.totals.work.count, i);
  }
  const before = await readFile(f.ledgerPath, "utf8");
  assert.equal((await autoAccumulate(f)).added.length, 0);
  assert.equal(await readFile(f.ledgerPath, "utf8"), before);
  assert.equal((await readLedger(f.ledgerPath)).totals.work.seconds, 6);
});
test("active run ignored, aborted excluded even with completion, missing duration visible", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), start("active"), context(f.projectRoot, "active"), start("aborted"), context(f.projectRoot, "aborted"), event("event_msg", { type: "turn_aborted" }), complete("aborted"), context(f.projectRoot, "missing"), complete("missing", null)]);
  const result = await discoverCompletedWorkRuns(f);
  assert.equal(result.completed.length, 0);
  assert.equal(result.active, 1); assert.equal(result.aborted, 1); assert.equal(result.missingAuthority, 1);
});
test("resumed active turn cannot reuse an old completion", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a"), start("a"), context(f.projectRoot, "a")]);
  assert.equal((await discoverCompletedWorkRuns(f)).completed.length, 0);
});
test("manual sync recovery/dry-run preserves ledger; repeated sync adds zero", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a")]);
  const original = await readFile(f.ledgerPath, "utf8");
  assert.equal((await autoAccumulate({ ...f, dryRun: true })).added.length, 1);
  assert.equal(await readFile(f.ledgerPath, "utf8"), original);
  assert.equal((await autoAccumulate(f)).added.length, 1);
  assert.equal((await autoAccumulate(f)).added.length, 0);
});
test("main isolation requires exact session AND per-turn root, not TV keywords", async (t) => {
  const f = await fixture(t);
  const other = `${f.projectRoot}-main`;
  await f.writeEvents([meta(other), context(f.projectRoot, "a"), complete("a")]);
  assert.equal((await discoverCompletedWorkRuns(f)).completed.length, 0);
  await f.writeEvents([meta(f.projectRoot), context(other, "a"), complete("a"), complete("missing-context")]);
  const result = await discoverCompletedWorkRuns(f);
  assert.equal(result.completed.length, 0); assert.equal(result.uncertain, 2);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), context(other, "a"), context(f.projectRoot, "a"), complete("a")]);
  assert.equal((await discoverCompletedWorkRuns(f)).completed.length, 0);
});
test("subagent, guardian and fork sessions are excluded", async (t) => {
  const f = await fixture(t);
  for (const extra of [{ source: { subagent: {} } }, { thread_source: "guardian_review" }, { forked_from_id: "parent" }]) {
    await f.writeEvents([meta(f.projectRoot, extra), context(f.projectRoot, "a"), complete("a")]);
    assert.equal((await discoverCompletedWorkRuns(f)).completed.length, 0);
  }
});
test("uncertain classification is excluded; never inherit previous turn/tool output", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a"), context(f.projectRoot, "b"), event("response_item", { type: "custom_tool_call_output", output: "Work Time: TV.Setup / IMPLEMENTATION" }), complete("b", 1000, { last_agent_message: "Thanks" })]);
  const result = await discoverCompletedWorkRuns(f);
  assert.equal(result.completed.length, 1); assert.equal(result.uncertain, 1);
});
test("pre-governance bootstrap compatibility still requires actual duration", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a", 121217, { last_agent_message: "## 1. Opgavetype\n\nAnalyse — bootstrap\nTV REPOSITORY BOOTSTRAP READY" })]);
  const [found] = (await discoverCompletedWorkRuns(f)).completed;
  assert.equal(found.phase, "TV.Bootstrap"); assert.equal(found.seconds, 121);
});
test("malformed duration and timestamp fail before writing", async (t) => {
  const f = await fixture(t);
  const original = await readFile(f.ledgerPath, "utf8");
  for (const duration of ["1000", -1, 0, 1.5]) {
    await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a", duration)]);
    await assert.rejects(autoAccumulate(f), /duration_ms/);
    assert.equal(await readFile(f.ledgerPath, "utf8"), original);
  }
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a", 1000, { completed_at: 1 })]);
  await assert.rejects(autoAccumulate(f), /timestamp mismatch/);
});
test("partial log tail can recover; malformed full TV line fails closed", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a")]);
  await appendFile(f.historyPath, "{\"type\":");
  assert.equal((await discoverCompletedWorkRuns(f)).partial, 1);
  await appendFile(f.historyPath, "\n");
  await assert.rejects(autoAccumulate(f), /Malformed TV session/);
});
test("identical copied session deduplicates, conflicting copied session fails", async (t) => {
  const f = await fixture(t);
  await f.writeEvents([meta(f.projectRoot), context(f.projectRoot, "a"), complete("a")]);
  await writeFile(join(f.sessionsRoot, "copy.jsonl"), await readFile(f.historyPath));
  assert.equal((await autoAccumulate(f)).added.length, 1);
  await writeFile(join(f.sessionsRoot, "copy.jsonl"), `${[meta(f.projectRoot), context(f.projectRoot, "a"), complete("a", 2000)].join("\n")}\n`);
  await assert.rejects(autoAccumulate(f), /conflicting duplicate/);
});
test("atomic rollback before and after rename preserves original and permits recovery", async (t) => {
  const f = await fixture(t);
  const original = await readFile(f.ledgerPath, "utf8");
  for (const simulateFailure of ["before-rename", "after-rename"]) {
    await assert.rejects(atomicReconcile({ ...f, additions: [run()], simulateFailure }), /Simulated/);
    assert.equal(await readFile(f.ledgerPath, "utf8"), original);
    assert.deepEqual(await readdir(f.projectRoot), ["ledger.json"]);
  }
  assert.equal((await atomicReconcile({ ...f, additions: [run()] })).added.length, 1);
});
test("concurrent/stale lock fails closed and does not remove another writer's lock", async (t) => {
  const f = await fixture(t);
  const lock = join(f.projectRoot, ".work-time-ledger.lock");
  await writeFile(lock, "synthetic-owner");
  await assert.rejects(atomicReconcile({ ...f, additions: [run()] }), /EEXIST/);
  assert.equal(await readFile(lock, "utf8"), "synthetic-owner");
  assert.equal((await readLedger(f.ledgerPath)).totals.work.count, 0);
});
test("concurrent additions serialize or fail visibly; retry never loses a run", async (t) => {
  const f = await fixture(t);
  const results = await Promise.allSettled([atomicReconcile({ ...f, additions: [run("a")] }), atomicReconcile({ ...f, additions: [run("b")] })]);
  assert.ok(results.some((r) => r.status === "fulfilled"));
  for (const result of results) if (result.status === "rejected") assert.equal(result.reason.code, "EEXIST");
  await atomicReconcile({ ...f, additions: [run("a"), run("b")] });
  assert.equal((await readLedger(f.ledgerPath)).totals.work.count, 2);
});
test("unavailable history and corrupt existing ledger fail without writes", async (t) => {
  const f = await fixture(t);
  await assert.rejects(autoAccumulate({ ...f, sessionsRoot: join(f.sessionsRoot, "missing") }), /ENOENT/);
  await writeFile(f.ledgerPath, "broken-json\n");
  await assert.rejects(autoAccumulate(f));
  assert.equal(await readFile(f.ledgerPath, "utf8"), "broken-json\n");
});
test("local calendar filter differs from UTC at a timezone boundary", () => {
  const code = `import { emptyLedger, reconcile, renderCommand } from './scripts/work-time-core.mjs';
    const run = ${JSON.stringify({ ...run(), completedAt: "2026-09-01T00:30:00Z" })};
    console.log(renderCommand(reconcile(emptyLedger(), [run]).data, ['month','2026-08']));`;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", code], { encoding: "utf8", env: { ...process.env, TZ: "America/Los_Angeles" } });
  assert.match(output, /Work:\s+00:00:02\s+1 runs/);
});
test("ledger rejects duplicate keys, invalid source, tampered totals and invalid calendar date", () => {
  const data = reconcile(emptyLedger(), [run()]).data;
  for (const mutate of [
    (d) => d.runs.push(run()), (d) => { d.runs[0].source = "MAIN"; },
    (d) => { d.runs[0].completedAt = "2026-02-30T00:00:00Z"; },
    (d) => { d.totals.work.seconds++; }, (d) => { d.totals.categories.IMPLEMENTATION++; },
    (d) => { d.totals.phases["TV.Setup"]++; }, (d) => { d.project = "ceebos-main"; },
    (d) => { d.runs[0].prompt = "not allowed"; },
  ]) {
    const copy = structuredClone(data); mutate(copy); assert.throws(() => validateLedger(copy), /integrity/);
  }
});
test("ChatGPT timestamp source adds independently, fails on duplicate or guessed duration", () => {
  const data = reconcile(emptyLedger(), [run()]).data;
  const entry = { source: "CHATGPT", entryId: "chat-1", start: "2026-09-03T07:00:00Z", end: "2026-09-03T07:02:00Z", seconds: 120, phase: "TV.0", category: "ANALYSIS_AUDIT", authority: "EXPLICIT_TIMESTAMPS", reference: "synthetic-conversation" };
  data.chatgpt = [entry]; data.totals = totalsFor(data.runs, data.chatgpt);
  assert.equal(validateLedger(data).totals.seconds, 122);
  assert.match(renderCommand(data, ["source", "chatgpt"]), /00:02:00/);
  for (const fields of [{ seconds: 121 }, { source: "WORK" }, { end: entry.start }, { authority: "ESTIMATE" }]) {
    assert.throws(() => validateLedger({ ...data, chatgpt: [{ ...entry, ...fields }] }), /integrity/);
  }
  assert.throws(() => validateLedger({ ...data, chatgpt: [entry, entry] }), /duplicate/);
});
test("CLI command contract and invalid options", () => {
  const data = reconcile(emptyLedger(), [run()]).data;
  for (const args of [[], ["help"], ["source", "work"], ["source", "chatgpt"], ["sources"], ["phase", "TV.Setup"], ["category", "implementation"], ["categories"], ["phases"], ["today"], ["month", "2026-09"], ["top", "10"]]) assert.equal(typeof renderCommand(data, args), "string");
  for (const args of [["phase", "main"], ["category", "billing"], ["source", "claude"], ["month", "2026-13"], ["top", "21"], ["help", "extra"], ["today", "extra"]]) assert.throws(() => renderCommand(data, args));
  const descendants = reconcile(emptyLedger(), [{ ...run("1"), phase: "TV.1" }, { ...run("2"), phase: "TV.1.1" }, { ...run("3"), phase: "TV.10" }]).data;
  assert.match(renderCommand(descendants, ["phase", "TV.1"]), /Work:\s+00:00:04\s+2 runs/);
});
test("local report timestamp formatting and local day/month filters", () => {
  assert.deepEqual(formatReportTimestamp(new Date(2027, 11, 31, 23, 59)), { date: "31/12/2027", time: "23:59" });
  const data = reconcile(emptyLedger(), [run()]).data;
  assert.match(renderCommand(data, ["today"], new Date(time)), /Work:\s+00:00:02\s+1 runs/);
  assert.match(renderCommand(data, ["month", "2025-01"]), /Work:\s+00:00:00\s+0 runs/);
});
test("real CLI help and standard report are read-only", async () => {
  const ledger = new URL("../docs/work-time-ledger.json", import.meta.url);
  const before = await readFile(ledger, "utf8");
  assert.match(execFileSync(process.execPath, ["scripts/work-time.mjs", "help"], { encoding: "utf8" }), /sync --dry-run/);
  assert.match(execFileSync(process.execPath, ["scripts/work-time.mjs"], { encoding: "utf8" }), /CEEBOS TV/);
  assert.equal(await readFile(ledger, "utf8"), before);
});
