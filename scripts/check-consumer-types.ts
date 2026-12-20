/**
 * Packs the package with pnpm (the same tool the publish workflow uses), checks
 * that the published manifest has no install-time scripts, installs the tarball
 * into a clean project, and type-checks consumer-check/ against it.
 */
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const tsc = join(root, "node_modules", ".bin", "tsc");

const run = (cmd: string, args: string[], cwd: string) => {
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
};

// --ignore-scripts keeps the repo's own prepare (husky) out of this check.
run(tsc, ["-p", "tsconfig.build.json"], root);

const packDir = mkdtempSync(join(tmpdir(), "grs-pack-"));
run("pnpm", ["pack", "--ignore-scripts", "--pack-destination", packDir], root);
const tarball = readdirSync(packDir).find((f) => f.endsWith(".tgz"));
if (!tarball) {
  throw new Error("pnpm pack produced no tarball");
}
const tgz = join(packDir, tarball);

// Consumers do not have this repo's dev tools, so no install-time script may ship.
const manifest = JSON.parse(
  execFileSync("tar", ["-xOzf", tgz, "package/package.json"], {
    encoding: "utf8",
  }),
) as { scripts?: Record<string, string> };
const installScripts = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
].filter((name) => manifest.scripts?.[name] !== undefined);
if (installScripts.length > 0) {
  throw new Error(
    `published manifest has install scripts: ${installScripts.join(", ")}`,
  );
}

const consumer = mkdtempSync(join(tmpdir(), "grs-consumer-"));
writeFileSync(
  join(consumer, "package.json"),
  JSON.stringify({ name: "consumer", private: true, type: "module" }),
);
run("npm", ["install", tgz, "--no-audit", "--no-fund"], consumer);

cpSync(join(root, "consumer-check"), consumer, { recursive: true });
run(tsc, ["-p", join(consumer, "tsconfig.json")], consumer);
console.log("consumer types OK; published manifest has no install scripts");
