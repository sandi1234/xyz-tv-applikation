import { readdir, readFile } from "node:fs/promises";
import { join, relative, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("..", import.meta.url));
const files = [];
async function visit(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if ([".git", "node_modules", ".codex", ".tmp"].includes(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await visit(path);
    else if (entry.isFile()) files.push(path);
  }
}
await visit(root);
const issues = [];
for (const file of files) {
  const name = relative(root, file);
  const bytes = await readFile(file);
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) issues.push(`${name}: BOM`);
  let text;
  try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { issues.push(`${name}: invalid UTF-8`); continue; }
  if (text.includes("\r") || !text.endsWith("\n") || /[\t ]+$/m.test(text)) issues.push(`${name}: newline/whitespace policy`);
  // Targeted heuristic scan, not a guarantee that all secrets can be detected.
  const patterns = [/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/, /\b(?:sk-proj-|ghp_|github_pat_)[A-Za-z0-9_-]{16,}/, /\bAKIA[A-Z0-9]{16}\b/, /(?:password|api[_-]?key|secret|access[_-]?token)\s*[:=]\s*["'][A-Za-z0-9+/=_-]{16,}["']/i];
  if (patterns.some((pattern) => pattern.test(text))) issues.push(`${name}: potential secret (value withheld)`);
  if (/(^|[/\\])\.env(?:\.|$)/.test(name) && !name.endsWith(".env.example")) issues.push(`${name}: forbidden environment file`);
  if (file.endsWith(".mjs")) {
    try { execFileSync(process.execPath, ["--check", file], { stdio: "pipe" }); }
    catch { issues.push(`${name}: syntax check failed`); }
  }
  if (file.endsWith(".json")) { try { JSON.parse(text); } catch { issues.push(`${name}: invalid JSON`); } }
  if (file.endsWith(".md")) {
    for (const match of text.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
      const target = match[1];
      if (/^https?:|^#/.test(target)) continue;
      try { await readFile(resolve(dirname(file), target.split("#")[0])); }
      catch { issues.push(`${name}: broken local documentation link`); }
    }
  }
}
if (issues.length) { console.error(issues.join("\n")); process.exitCode = 1; }
else console.log(`PASS: ${files.length} files; syntax, UTF-8/BOM, LF/whitespace, JSON, local doc links and targeted secret scan.`);
