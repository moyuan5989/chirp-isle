// Loaded first: populates process.env from .env files before other modules read it.
// Order (first wins): real env → chirp-isle/.env → optional shared secrets file named by SECRETS_ENV_FILE (only the keys we need).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function load(file: string, only?: Set<string>) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || (only && !only.has(m[1]))) continue;
    const raw = m[2].trim();
    const q = raw.match(/^(["'])(.*)\1/); // quoted: take it verbatim; bare: drop a trailing " # comment"
    if (process.env[m[1]] === undefined) process.env[m[1]] = q ? q[2] : raw.replace(/\s+#.*$/, "");
  }
}

load(path.join(root, ".env"));
const shared = process.env.SECRETS_ENV_FILE?.replace(/^~(?=\/)/, process.env.HOME ?? "~");
if (shared) load(path.resolve(root, shared), new Set(["ANTHROPIC_API_KEY"]));

export const ROOT = root;
