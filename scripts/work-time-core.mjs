// TV adaptation of Ceebos-main's source, duration, aggregation and CLI contracts.
import { isDeepStrictEqual } from "node:util";

export const CATEGORIES = Object.freeze({
  IMPLEMENTATION: "Implementation",
  ANALYSIS_AUDIT: "Analyse/audit",
  UI_POLISH: "UI/polish",
  VALIDATION_RELEASE: "Validering/release",
});
export function requireValid(condition, reason) {
  if (!condition) throw new Error(`Work-time integrity: ${reason}`);
}
export function timestamp(value) {
  requireValid(typeof value === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value), "invalid timestamp");
  const ms = Date.parse(value);
  requireValid(Number.isFinite(ms) && new Date(ms).toISOString() === value.replace(/(?<!\.\d{3})Z$/, ".000Z"), "invalid calendar timestamp");
  return ms;
}
export const phaseValid = (phase) => typeof phase === "string" && /^TV\.(?:Setup|Bootstrap|\d+(?:\.[0-9a-z]+)*)$/.test(phase);
const idValid = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
export const runKey = (run) => `${run.sessionId}:${run.turnId}`;
function keys(value, expected) {
  requireValid(value && typeof value === "object" && !Array.isArray(value) && isDeepStrictEqual(Object.keys(value).sort(), [...expected].sort()), "unexpected fields");
}
export function validateRun(run) {
  keys(run, ["source", "sessionId", "turnId", "durationMs", "seconds", "completedAt", "phase", "category"]);
  requireValid(run.source === "WORK", "invalid Work source");
  requireValid(idValid(run.sessionId) && idValid(run.turnId), "invalid session/turn ID");
  requireValid(Number.isSafeInteger(run.durationMs) && run.durationMs > 0 && run.seconds === Math.round(run.durationMs / 1000), "invalid duration authority");
  timestamp(run.completedAt);
  requireValid(phaseValid(run.phase) && Object.hasOwn(CATEGORIES, run.category), "invalid phase/category");
}
function validateChat(entry) {
  keys(entry, ["source", "entryId", "start", "end", "seconds", "phase", "category", "authority", "reference"]);
  requireValid(entry.source === "CHATGPT" && idValid(entry.entryId), "invalid ChatGPT source/ID");
  const seconds = (timestamp(entry.end) - timestamp(entry.start)) / 1000;
  requireValid(Number.isSafeInteger(seconds) && seconds > 0 && seconds === entry.seconds, "ChatGPT duration mismatch");
  requireValid(entry.authority === "EXPLICIT_TIMESTAMPS" && idValid(entry.reference), "invalid ChatGPT authority/reference");
  requireValid(phaseValid(entry.phase) && Object.hasOwn(CATEGORIES, entry.category), "invalid ChatGPT phase/category");
}
export function totalsFor(runs, chatgpt) {
  const sum = (items) => items.reduce((total, item) => total + item.seconds, 0);
  const categories = Object.fromEntries(Object.keys(CATEGORIES).map((key) => [key, 0]));
  const phases = {};
  for (const item of [...runs, ...chatgpt]) {
    categories[item.category] += item.seconds;
    phases[item.phase] = (phases[item.phase] ?? 0) + item.seconds;
  }
  const seconds = sum(runs) + sum(chatgpt);
  requireValid(Number.isSafeInteger(seconds), "total exceeds safe integer");
  return { work: { count: runs.length, seconds: sum(runs) }, chatgpt: { count: chatgpt.length, seconds: sum(chatgpt) }, seconds, categories, phases };
}
export function validateLedger(data) {
  keys(data, ["version", "project", "runs", "chatgpt", "totals"]);
  requireValid(data.version === 1 && data.project === "ceebos-tv", "invalid ledger version/project");
  requireValid(Array.isArray(data.runs) && Array.isArray(data.chatgpt), "invalid entries");
  data.runs.forEach(validateRun);
  data.chatgpt.forEach(validateChat);
  requireValid(new Set(data.runs.map(runKey)).size === data.runs.length, "duplicate Work run");
  requireValid(new Set(data.chatgpt.map((entry) => entry.entryId)).size === data.chatgpt.length, "duplicate ChatGPT entry");
  const totals = totalsFor(data.runs, data.chatgpt);
  requireValid(isDeepStrictEqual(totals, data.totals), "total/category/phase mismatch");
  // Validate each source independently as well as the combined breakdown.
  for (const entries of [data.runs, data.chatgpt]) {
    const grouped = totalsFor(entries, []);
    requireValid(Object.values(grouped.categories).reduce((a, b) => a + b, 0) === grouped.seconds && Object.values(grouped.phases).reduce((a, b) => a + b, 0) === grouped.seconds, "source aggregation mismatch");
  }
  return data;
}
export function emptyLedger() {
  return { version: 1, project: "ceebos-tv", runs: [], chatgpt: [], totals: totalsFor([], []) };
}
export function reconcile(data, additions) {
  validateLedger(data);
  const known = new Map(data.runs.map((run) => [runKey(run), run]));
  const added = [];
  for (const run of additions) {
    validateRun(run);
    const previous = known.get(runKey(run));
    if (previous) requireValid(isDeepStrictEqual(previous, run), "conflicting duplicate authority");
    else { known.set(runKey(run), run); added.push(run); }
  }
  const runs = [...data.runs, ...added];
  return { data: validateLedger({ ...data, runs, totals: totalsFor(runs, data.chatgpt) }), added };
}
export function formatDuration(seconds) {
  return [Math.floor(seconds / 3600), Math.floor(seconds % 3600 / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
export function formatReportTimestamp(now = new Date()) {
  const pad = (n) => String(n).padStart(2, "0");
  return { date: `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`, time: `${pad(now.getHours())}:${pad(now.getMinutes())}` };
}
const localDay = (value) => { const d = new Date(value); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const HELP = ["CEEBOS TV WORK TIME – KOMMANDOER", "npm run work-time", ...["help", "sync", "sync --dry-run", "source work", "source chatgpt", "sources", "phase TV.0", "category implementation", "categories", "phases", "today", "month YYYY-MM", "top <n>"].map((s) => `npm run work-time -- ${s}`), "Read-only rapporter. sync er recovery; auto-accumulate køres af agenten ved turn-start."].join("\n");
export function renderCommand(data, args = [], now = new Date()) {
  validateLedger(data);
  const [command, value] = args;
  if (["help", "--help"].includes(command) && args.length === 1) return HELP;
  let entries = [...data.runs, ...data.chatgpt];
  let heading = "CEEBOS TV – DOKUMENTERET UDVIKLINGSINDSATS";
  const unary = ["sources", "categories", "phases", "today"];
  const binary = ["source", "phase", "category", "month", "top"];
  requireValid(args.length === 0 || (unary.includes(command) && args.length === 1) || (binary.includes(command) && args.length === 2), "invalid command; use help");
  if (command === "source") {
    requireValid(["work", "chatgpt"].includes(value.toLowerCase()), "invalid source");
    entries = entries.filter((e) => e.source === value.toUpperCase());
  }
  if (command === "phase") {
    requireValid(phaseValid(value), "invalid phase");
    entries = entries.filter((e) => e.phase === value || e.phase.startsWith(`${value}.`));
  }
  if (command === "category") {
    const aliases = { analysis: "ANALYSIS_AUDIT", analyse: "ANALYSIS_AUDIT", audit: "ANALYSIS_AUDIT", ui: "UI_POLISH", polish: "UI_POLISH", validation: "VALIDATION_RELEASE", release: "VALIDATION_RELEASE" };
    const category = aliases[value.toLowerCase()] ?? value.toUpperCase();
    requireValid(Object.hasOwn(CATEGORIES, category), "invalid category");
    entries = entries.filter((e) => e.category === category);
  }
  if (command === "month" || command === "today") {
    requireValid(command !== "month" || /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value), "month requires YYYY-MM");
    const query = command === "today" ? localDay(now) : value;
    entries = entries.filter((e) => localDay(e.completedAt ?? e.start).startsWith(query));
  }
  if (command === "top") {
    requireValid(/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 20, "top requires 1..20");
    return [`TOP ${value}`, ...entries.sort((a, b) => b.seconds - a.seconds).slice(0, Number(value)).map((e, i) => `${i + 1}. [${e.source}] ${e.phase} | ${e.category} | ${formatDuration(e.seconds)}`)].join("\n");
  }
  if (command) heading += ` — ${command}${value ? ` ${value}` : ""}`;
  const totals = totalsFor(entries.filter((e) => e.source === "WORK"), entries.filter((e) => e.source === "CHATGPT"));
  const generated = formatReportTimestamp(now);
  const lines = [heading, "", `Dato:             ${generated.date}`, `Tid:              ${generated.time}`, "", `Samlet tid:       ${formatDuration(totals.seconds)}`, `Decimal timer:    ${(totals.seconds / 3600).toFixed(2).replace(".", ",")} timer`, "", "Kilder:", `Work:             ${formatDuration(totals.work.seconds)}   ${totals.work.count} runs`, `ChatGPT:          ${formatDuration(totals.chatgpt.seconds)}   ${totals.chatgpt.count} entries`, "", "Fordeling:"];
  for (const [key, seconds] of Object.entries(totals.categories)) lines.push(`${CATEGORIES[key].padEnd(24)} ${formatDuration(seconds)}${command === "categories" ? `  ${key}` : ""}`);
  if (["phases", "phase"].includes(command)) for (const [phase, seconds] of Object.entries(totals.phases)) lines.push(`${phase.padEnd(24)} ${formatDuration(seconds)}`);
  return lines.join("\n");
}
