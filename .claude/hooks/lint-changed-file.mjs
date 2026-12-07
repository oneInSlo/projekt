import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();

let input;
try {
  input = JSON.parse(readFileSync(0, "utf8"));
} catch {
  process.exit(0);
}

const filePath = input?.tool_input?.file_path;
if (!filePath) process.exit(0);

const absolute = path.resolve(projectDir, filePath);
const relative = path.relative(projectDir, absolute).split(path.sep).join("/");

const targets = [
  {
    name: "ESLint",
    cwd: "backend",
    bin: "node_modules/eslint/bin/eslint.js",
    match: (p) =>
      p.startsWith("backend/") &&
      p.endsWith(".js") &&
      !p.startsWith("backend/node_modules/") &&
      !p.startsWith("backend/coverage/"),
  },
  {
    name: "oxlint",
    cwd: "frontend",
    bin: "node_modules/oxlint/bin/oxlint",
    args: ["--deny-warnings"],
    match: (p) =>
      p.startsWith("frontend/src/") &&
      /\.(ts|tsx|js|jsx)$/.test(p) &&
      !p.startsWith("frontend/src/components/ui/"),
  },
  {
    name: "oxlint",
    cwd: "mcp-server",
    bin: "node_modules/oxlint/bin/oxlint",
    args: ["--deny-warnings"],
    match: (p) => p.startsWith("mcp-server/src/") && p.endsWith(".ts"),
  },
];

const target = targets.find((t) => t.match(relative));
if (!target) process.exit(0);

const cwd = path.join(projectDir, target.cwd);
const bin = path.join(cwd, target.bin);
if (!existsSync(bin)) {
  process.stderr.write(`${target.name} ni nameščen (zaženi npm ci v ${target.cwd}/), lint preskočen.\n`);
  process.exit(0);
}

const result = spawnSync(process.execPath, [bin, "--fix", ...(target.args ?? []), path.relative(cwd, absolute)], {
  cwd,
  encoding: "utf8",
});

if (result.status !== 0) {
  process.stderr.write(
    `${target.name} je našel napake v ${relative}. Popravi jih:\n${result.stdout}${result.stderr}`
  );
  process.exit(2);
}

process.exit(0);
