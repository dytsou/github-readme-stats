/**
 * Packs the package, installs the tarball into a clean project, and type-checks
 * consumer-check/ against it. Catches declarations that do not resolve or drift
 * from the intended public types.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const tsc = join(root, "node_modules", ".bin", "tsc");

const run = (cmd: string, args: string[], cwd: string) => {
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
};

// npm pack skips prepack here, so build dist first.
run(tsc, ["-p", "tsconfig.build.json"], root);

const packDir = mkdtempSync(join(tmpdir(), "grs-pack-"));
const tarball = execFileSync(
  "npm",
  ["pack", "--ignore-scripts", "--pack-destination", packDir],
  { cwd: root, encoding: "utf8" },
)
  .trim()
  .split("\n")
  .pop();

const consumer = mkdtempSync(join(tmpdir(), "grs-consumer-"));
writeFileSync(
  join(consumer, "package.json"),
  JSON.stringify({ name: "consumer", private: true, type: "module" }),
);
run(
  "npm",
  ["install", join(packDir, String(tarball)), "--no-audit", "--no-fund"],
  consumer,
);

cpSync(join(root, "consumer-check"), consumer, { recursive: true });
run(tsc, ["-p", join(consumer, "tsconfig.json")], consumer);
console.log("consumer types OK");
