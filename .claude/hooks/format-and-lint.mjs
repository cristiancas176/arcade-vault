// PostToolUse hook: runs ESLint (--fix) and Prettier on the file Claude just wrote.
// Exit code 2 sends stderr back to Claude so it fixes what could not be auto-fixed.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "../..");
const input = JSON.parse(readFileSync(0, "utf8"));
const filePath = input.tool_response?.filePath ?? input.tool_input?.file_path;
if (!filePath) process.exit(0);

const file = path.resolve(root, filePath);
const relative = path.relative(root, file);
const isOutside = relative.startsWith("..") || path.isAbsolute(relative);
if (isOutside || !existsSync(file)) process.exit(0);

// Runs the tool's JS entry point with node: no shell, so any path is safe.
function run(name, script, args) {
  const bin = path.join(root, "node_modules", script);
  if (!existsSync(bin)) return `${name} is not installed. Run npm install.`;
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: "utf8",
  });
  if (result.status === 0) return null;
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`.trim();
  return `${name} failed on ${relative}:\n${output || result.error}`;
}

const errors = [];

if (/\.[cm]?[jt]sx?$/.test(file)) {
  errors.push(
    run("ESLint", "eslint/bin/eslint.js", ["--fix", "--no-warn-ignored", file]),
  );
}

// Prettier goes last so the final format is always its own.
errors.push(
  run("Prettier", "prettier/bin/prettier.cjs", [
    "--write",
    "--ignore-unknown",
    "--log-level=warn",
    file,
  ]),
);

const failures = errors.filter(Boolean);
if (failures.length > 0) {
  console.error(failures.join("\n\n"));
  process.exit(2);
}
