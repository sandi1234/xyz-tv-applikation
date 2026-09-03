// Local rollout adapter based on Ceebos-main; no main-history baseline or totals.
import { createReadStream } from "node:fs";
import { open, readFile, readdir, realpath, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import { join, dirname, basename, resolve, normalize } from "node:path";
import { randomUUID } from "node:crypto";
import { CATEGORIES, emptyLedger, phaseValid, reconcile, requireValid, runKey, timestamp, validateLedger, validateRun } from "./work-time-core.mjs";

const pathKey = (value) => process.platform === "win32" ? normalize(resolve(value)).toLowerCase() : normalize(resolve(value));
export function defaultSessionsRoot() {
  return join(process.env.CODEX_HOME || join(homedir(), ".codex"), "sessions");
}
async function inventory(root) {
  const files = [];
  let directories = 0;
  async function visit(path) {
    requireValid(++directories <= 10000, "session directory limit exceeded");
    for (const entry of await readdir(path, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) await visit(join(path, entry.name));
      if (entry.isFile() && entry.name.endsWith(".jsonl")) files.push(join(path, entry.name));
      requireValid(files.length <= 10000, "session file limit exceeded");
    }
  }
  await visit(root);
  return files.sort();
}
async function* lines(path) {
  const stream = createReadStream(path, { encoding: "utf8" });
  let buffer = "";
  try {
    for await (const chunk of stream) {
      buffer += chunk;
      let end;
      while ((end = buffer.indexOf("\n")) >= 0) {
        requireValid(Buffer.byteLength(buffer.slice(0, end)) <= 32 * 1024 * 1024, "session line limit exceeded");
        yield { text: buffer.slice(0, end), tail: false };
        buffer = buffer.slice(end + 1);
      }
      requireValid(Buffer.byteLength(buffer) <= 32 * 1024 * 1024, "session line limit exceeded");
    }
    if (buffer) yield { text: buffer, tail: true };
  } finally { stream.destroy(); }
}
function classification(finalMessage) {
  if (typeof finalMessage !== "string") return null;
  // Only the final answer's explicit marker, never arbitrary tool output or a previous turn.
  const markers = [...finalMessage.matchAll(/^Work Time: (TV\.[A-Za-z0-9.]+) \/ ([A-Z_]+)\s*$/gm)];
  if (markers.length === 1 && phaseValid(markers[0][1]) && Object.hasOwn(CATEGORIES, markers[0][2])) return { phase: markers[0][1], category: markers[0][2] };
  // Narrow compatibility for the one pre-governance bootstrap closure.
  if (finalMessage.trimEnd().endsWith("TV REPOSITORY BOOTSTRAP READY") && /Opgavetype[\s\S]{0,40}Analyse/.test(finalMessage)) return { phase: "TV.Bootstrap", category: "ANALYSIS_AUDIT" };
  return null;
}
export async function discoverCompletedWorkRuns({ sessionsRoot = defaultSessionsRoot(), projectRoot }) {
  requireValid(typeof projectRoot === "string", "projectRoot required");
  const expected = pathKey(await realpath(projectRoot));
  const result = { completed: [], uncertain: 0, missingAuthority: 0, active: 0, aborted: 0, partial: 0, excludedSessions: 0, filesInspected: 0 };
  for (const file of await inventory(sessionsRoot)) {
    result.filesInspected++;
    let sessionId;
    let accepted = false;
    const turns = new Map();
    let currentTurn;
    let eventCount = 0;
    for await (const line of lines(file)) {
      let event;
      try { event = JSON.parse(line.text); }
      catch {
        if (accepted && !line.tail) throw new Error("Malformed TV session authority; no writes performed");
        if (line.tail) result.partial++;
        if (!accepted) break;
        continue;
      }
      requireValid(++eventCount <= 1000000, "session event limit exceeded");
      const payload = event.payload ?? {};
      if (event.type === "session_meta") {
        requireValid(!sessionId, "duplicate session metadata");
        if (typeof payload.cwd !== "string" || pathKey(payload.cwd) !== expected || payload.thread_source === "guardian_review" || payload.source?.subagent || payload.forked_from_id || payload.forkedFromId) {
          result.excludedSessions++; break;
        }
        sessionId = payload.id ?? payload.session_id;
        requireValid(typeof sessionId === "string", "missing session identity");
        accepted = true;
        continue;
      }
      if (!accepted) break;
      const id = payload.turn_id;
      if (event.type === "event_msg" && payload.type === "task_started" && id) {
        const turn = turns.get(id) ?? {};
        // A resumed turn is not complete until its latest lifecycle terminates.
        turns.set(id, { ...turn, completion: undefined, aborted: false });
        currentTurn = id;
      }
      if (event.type === "turn_context" && id) {
        const turn = turns.get(id) ?? {};
        const matches = typeof payload.cwd === "string" && pathKey(payload.cwd) === expected;
        turns.set(id, { ...turn, matches: turn.matches === false ? false : matches });
        currentTurn = id;
      }
      if (event.type !== "event_msg") continue;
      if (["turn_aborted", "task_aborted", "task_failed"].includes(payload.type)) {
        const abortedId = id ?? currentTurn;
        if (abortedId) turns.set(abortedId, { ...turns.get(abortedId), aborted: true });
      }
      if (payload.type === "task_complete") {
        requireValid(typeof id === "string", "completion missing turn ID");
        const turn = turns.get(id) ?? {};
        const completion = { timestamp: event.timestamp, payload };
        if (turn.completion) {
          const a = turn.completion;
          requireValid(a.payload.duration_ms === payload.duration_ms && a.timestamp === event.timestamp && a.payload.last_agent_message === payload.last_agent_message, "conflicting completion events");
        }
        turns.set(id, { ...turn, completion });
      }
    }
    for (const [turnId, turn] of turns) {
      if (turn.aborted) { result.aborted++; continue; }
      if (!turn.completion) { result.active++; continue; }
      if (turn.matches !== true) { result.uncertain++; continue; }
      const { payload, timestamp: eventTime } = turn.completion;
      if (payload.status && payload.status !== "completed") { result.aborted++; continue; }
      if (payload.duration_ms === undefined || payload.duration_ms === null) { result.missingAuthority++; continue; }
      // Present but malformed authority blocks the entire transaction.
      requireValid(Number.isSafeInteger(payload.duration_ms) && payload.duration_ms > 0, "malformed duration_ms");
      timestamp(eventTime);
      if (payload.completed_at !== undefined) requireValid(Number.isSafeInteger(payload.completed_at) && Math.floor(Date.parse(eventTime) / 1000) === payload.completed_at, "completion timestamp mismatch");
      const classified = classification(payload.last_agent_message);
      if (!classified) { result.uncertain++; continue; }
      const run = { source: "WORK", sessionId, turnId, durationMs: payload.duration_ms, seconds: Math.round(payload.duration_ms / 1000), completedAt: eventTime, ...classified };
      validateRun(run);
      result.completed.push(run);
    }
  }
  // Exact copies are safe; conflicting copies cannot silently overwrite authority.
  const unique = reconcile(emptyLedger(), result.completed);
  result.completed = unique.data.runs.sort((a, b) => a.completedAt.localeCompare(b.completedAt) || runKey(a).localeCompare(runKey(b)));
  return result;
}
export async function readLedger(path) {
  return validateLedger(JSON.parse(await readFile(path, "utf8")));
}
async function durableWrite(path, text) {
  const handle = await open(path, "wx", 0o600);
  try { await handle.writeFile(text, "utf8"); await handle.sync(); }
  finally { await handle.close(); }
}
export async function atomicReconcile({ ledgerPath, additions, simulateFailure }) {
  const directory = dirname(ledgerPath);
  const lockPath = join(directory, ".work-time-ledger.lock");
  // Lock before reading: another agent cannot overwrite a newer accumulated total.
  const lock = await open(lockPath, "wx", 0o600);
  const nonce = randomUUID();
  const temporary = join(directory, `.work-time-ledger.${nonce}.tmp`);
  const backup = join(directory, `.work-time-ledger.${nonce}.backup`);
  let replaced = false;
  let preserveRecovery = false;
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, ledger: basename(ledgerPath) }));
    await lock.sync();
    const original = await readFile(ledgerPath, "utf8");
    const result = reconcile(validateLedger(JSON.parse(original)), additions);
    if (!result.added.length) return result;
    const serialized = `${JSON.stringify(result.data, null, 2)}\n`;
    await durableWrite(backup, original);
    await durableWrite(temporary, serialized);
    await readLedger(temporary);
    if (simulateFailure === "before-rename") throw new Error("Simulated pre-rename failure");
    await rename(temporary, ledgerPath);
    replaced = true;
    if (simulateFailure === "after-rename") throw new Error("Simulated post-rename failure");
    requireValid(await readFile(ledgerPath, "utf8") === serialized, "post-write mismatch");
    await readLedger(ledgerPath);
    return result;
  } catch (error) {
    if (replaced) {
      try { await rename(backup, ledgerPath); await readLedger(ledgerPath); }
      catch { preserveRecovery = true; throw new Error(`Rollback failed; preserve lock and backup ${basename(backup)} for manual recovery`, { cause: error }); }
    }
    throw error;
  } finally {
    await lock.close();
    if (!preserveRecovery) {
      await rm(temporary, { force: true });
      await rm(backup, { force: true });
      await rm(lockPath, { force: true });
    }
  }
}
export async function autoAccumulate({ ledgerPath, sessionsRoot, projectRoot, dryRun = false }) {
  const before = await readLedger(ledgerPath);
  const discovery = await discoverCompletedWorkRuns({ sessionsRoot, projectRoot });
  const result = dryRun ? reconcile(before, discovery.completed) : await atomicReconcile({ ledgerPath, additions: discovery.completed });
  return { ...result, discovery };
}
